export const repulsePhase='PHASE_2_REPULSE';
export const repulseDuration=2.2;
export const windupMs=500,travelMs=1400;
export function repulseRadius(event,now){
 return event.limit*Math.max(0,Math.min(1,(now-event.start-windupMs)/travelMs));
}
