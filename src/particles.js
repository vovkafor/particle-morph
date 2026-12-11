import * as T from 'three'

export function createParticles(firstShape, form, count) {
  const initial=form(firstShape,count)
  const grainGeometry = new T.PlaneGeometry(2, 2)
  const light = new T.InstancedBufferAttribute(new Float32Array(count), 1)
  light.setUsage(T.DynamicDrawUsage)
  grainGeometry.setAttribute('grainLight', light)
  // Shade the front hemisphere of each bead on a camera-facing plane.
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      attribute float grainLight;
      varying vec2 bead;
      varying vec3 tint;
      varying float motion;
      void main(){
        bead=position.xy;
        tint=instanceColor;
        motion=grainLight;
        vec4 center=modelViewMatrix*instanceMatrix[3];
        float radius=length(mat3(modelViewMatrix)*instanceMatrix[0].xyz);
        center.xy+=bead*radius;
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader: `
      varying vec2 bead;
      varying vec3 tint;
      varying float motion;
      void main(){
        float r2=dot(bead,bead);
        if(r2>1.) discard;
        float edge=1.-smoothstep(.74,1.,r2);
        float z=sqrt(max(0.,1.-r2));
        vec3 n=vec3(bead,z);
        float key=max(0.,dot(n,normalize(vec3(-.51,.62,.63))));
        float rim=pow(1.-z,1.9);
        float spec=pow(max(0.,dot(n,normalize(vec3(-.34,.44,.83)))),17.);
        float caustic=pow(max(0.,dot(n,normalize(vec3(.41,-.55,.73)))),9.);
        vec3 ice=mix(vec3(.28,.53,.71),vec3(.66,.86,.96),key*.77+rim*.18)*tint;
        ice+=vec3(.65,.83,.94)*spec*.55+vec3(.20,.47,.57)*caustic*.36;
        ice+=motion*(vec3(.19,.56,.73)*(.42+rim*.46)+vec3(.31,.45,.48)*spec);
        float alpha=edge*(.24+.16*z+.23*spec+.18*rim+.28*motion);
        gl_FragColor=vec4(ice, min(alpha,.89));
      }`
  })
  const mesh = new T.InstancedMesh(grainGeometry, material, count)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled = false
  const matrix = new T.Matrix4()
  const position = new T.Vector3()
  const color = new T.Color()
  const previous = new T.Vector3()
  const grains = Array.from({length: count}, (_, i) => {
    position.copy(initial[i].point)
    const size = (.0025 + Math.random() ** 1.5 * .006 + (i % 89 === 0 ? .0030 : 0)) * (initial[i].sizeScale ?? 1)
    matrix.makeScale(size, size, size).setPosition(position)
    mesh.setMatrixAt(i, matrix)
    color.setRGB(.78 + Math.random() * .22, .88 + Math.random() * .12, .97)
    mesh.setColorAt(i, color)

    return {
      current:position.clone(), origin:position.clone(), size,
      phase:Math.random()*Math.PI*2, latitude:Math.random()*2-1,
      radius:.14+Math.sqrt(Math.random())*.43,
      release:0, glow:0, wakeUntil:-Infinity, drift:new T.Vector3(), velocity:new T.Vector3()
    }
  })
  const shapes = new Map([[firstShape, initial]])
  let currentShape = firstShape
  let started = -Infinity
  let lastInput = -Infinity
  let localUntil=-Infinity
  let travelDirection = 1
  let maxDepth = Math.max(.001, ...initial.map(grain=>grain.depth))
  const {clamp, smoothstep, smootherstep} = T.MathUtils

  mesh.animate = (shape, direction, strokes, dt, time, reduced) => {
    const changed = shape !== currentShape
    if (changed) {
      currentShape = shape
      if (!shapes.has(shape)) shapes.set(shape,form(shape,count))
      maxDepth = Math.max(.001, ...shapes.get(shape).map(grain=>grain.depth))
    }
    if(!reduced && changed){
      started=lastInput=time
      travelDirection=direction
      for(const grain of grains){
        grain.origin.copy(grain.current)
        grain.drift.set(0,0,0)
        grain.velocity.set(0,0,0)
        grain.wakeUntil=-Infinity
        grain.release=(.45-travelDirection*grain.origin.x)*.28
      }
    }
    if(strokes.length)localUntil=time+4.1
    const elapsed = time-started
    const recall = time-lastInput-1.50
    const moving = !reduced && recall < 1.72
    const disturbed=!reduced && time<localUntil
    if (!moving && !disturbed && !changed && !mesh.userData.inMotion) return
    mesh.userData.inMotion = moving || disturbed
    const target = shapes.get(shape)
    const damping = Math.exp(-dt*5.4)

    grains.forEach((grain,i)=>{
      const {origin,phase,latitude,radius,release,size,current,drift,velocity} = grain
      const destination = target[i]
      previous.copy(current)
      position.copy(destination.point)
      let inFlight = 0
      if (moving) {
        const scatter = smootherstep(elapsed,release,release+.52+.21*Math.sin(phase)**2)
        const depth = clamp(destination.depth/maxDepth,0,1)
        const waveStart = depth*.78 + .09*Math.sin(destination.point.y*15+phase)
        const gather = smootherstep(recall,waveStart,waveStart+.71+.16*Math.sin(phase)**2)
        const angle = phase + travelDirection*elapsed*(.89+.42*Math.sin(phase*3.4)) + latitude*1.7
        const span = radius*(.86+.16*Math.sin(elapsed*2.4+latitude*8+phase))
        const eddy = .079*Math.sin(angle*2.0+latitude*6.1+elapsed*1.9)
        position.set(
          Math.cos(angle)*span + eddy,
          latitude*.365 + Math.sin(angle*1.27+latitude*3.3)*(.112-.05*Math.abs(latitude)),
          Math.sin(angle)*span + .084*Math.cos(angle+latitude*9)
        )
        position.lerpVectors(origin,position,scatter)
        position.lerp(destination.point,gather)
        position.addScaledVector(destination.normal,.055*Math.sin(gather*Math.PI))
        inFlight=scatter*(1-gather)
      }
      if(disturbed){
        for(const stroke of strokes){
          const {x,y,dx,dy,length,strength}=stroke
          const along=clamp(((current.x-x)*dx+(current.y-y)*dy)/(length*length),0,1)
          const sideX=current.x-x-dx*along
          const sideY=current.y-y-dy*along
          const distance=Math.hypot(sideX,sideY)
          const width=.037+.113*strength + .021*Math.sin(phase+along*8)
          if(distance>=width)continue
          const weight=1-smoothstep(distance,.012,width)
          const kick=weight*(.029+.66*strength)*Math.min(1,length/.074)
          const twist=Math.sin(phase+along*13+time*2.6)
          const directionX=dx/length, directionY=dy/length
          velocity.x+=kick*(directionX*.77-directionY*twist*.52+sideX*4)
          velocity.y+=kick*(directionY*.77+directionX*twist*.52+sideY*4)
          velocity.z+=kick*(.36*Math.cos(phase)+.55*twist)
          grain.wakeUntil=time+2+clamp(destination.depth/maxDepth,0,1)*.28
        }
        const awake=grain.wakeUntil>time
        if(awake || drift.lengthSq()+velocity.lengthSq()>.0000001){
          const recall=awake ? 0 : smoothstep(time,grain.wakeUntil,grain.wakeUntil+.27)
          const eddy=(1-recall)*Math.min(.48,drift.length()*3.4)*dt
          velocity.x+=Math.sin(phase+time*2.5+current.y*5)*eddy
          velocity.y+=Math.cos(phase+time*2.3+current.x*6)*eddy
          velocity.z+=Math.sin(phase*1.4+time*2.9)*eddy*.62
          velocity.addScaledVector(drift,-recall*22*dt)
            .multiplyScalar(Math.exp(-dt*(3.0+recall*5.8)))
          drift.addScaledVector(velocity,dt)
          if(drift.lengthSq()>.23)drift.setLength(.48)
          position.add(drift)
          inFlight=Math.max(inFlight,Math.min(.73,drift.length()*1.8))
        }
      } else {
        drift.set(0,0,0)
        velocity.set(0,0,0)
        grain.wakeUntil=-Infinity
      }
      position.y=clamp(position.y,-.436,.473)
      const radial=Math.hypot(position.x,position.z)
      const wall=.65-.098*smoothstep(position.y,.26,.475)
      if(radial>wall){
        position.x*=wall/radial
        position.z*=wall/radial
      }
      current.copy(position)
      matrix.makeScale(size,size,size).setPosition(position)
      mesh.setMatrixAt(i,matrix)
      const speed=position.distanceTo(previous)/Math.max(dt,.001)
      const sparkle=.27+.62*Math.sin(phase*2.8+time*2.5)**6
      const excitation=inFlight*.20+smoothstep(speed,.03,.9)*sparkle
      grain.glow=(moving||disturbed) ? Math.max(excitation,grain.glow*damping) : 0
      light.setX(i,Math.min(1,grain.glow))
    })
    light.needsUpdate=mesh.instanceMatrix.needsUpdate=true
  }
  return mesh
}
