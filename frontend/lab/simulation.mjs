// Teaching model in relative units. Both runs start at the same concentration,
// volume and zero pressure. The plant wall adds pressure as volume exceeds 1.
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
export const gradient=(v,c,plant)=>1/v-c-(plant?12*Math.max(v-1,0):0)
export const presets={strong:1.85,equal:1,weak:.72}
export const duration=18, changeAt=8
const rate=200
export function simulate(mode,concentration) {
  const bath=t=>mode==='rescue'?(t<changeAt?presets.strong:presets.weak):
    mode==='custom'?clamp(concentration,.7,2):presets[mode]
  function integrate(plant) {
    const values=new Float64Array(duration*rate+1)
    values[0]=1
    for(let i=1;i<values.length;i++){
      const v=values[i-1]
      values[i]=v+.385*gradient(v,bath((i-1)/rate),plant)/rate
    }
    return values
  }
  const wall=integrate(true),noWall=integrate(false)
  function sample(plant,t) {
    const arr=plant?wall:noWall,x=clamp(t,0,duration)*rate,k=Math.floor(x)
    return arr[k]+(arr[Math.min(k+1,arr.length-1)]-arr[k])*(x-k)
  }
  return {bath,sample}
}
