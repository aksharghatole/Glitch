// Pure results presentation; recording and payouts remain in the activity engine.
export function activitySummary(result, earned, previous, race=false) {
  if (!earned) return result?.reason || 'INCOMPLETE';
  const parts=[result.elapsed.toFixed(2)+'s', '+$'+earned.reward];
  const bestTime=race ? previous?.elapsed : previous;
  if (Number.isFinite(bestTime) && bestTime>0) {
    const rank=race && Number.isInteger(previous?.position) ? 'P'+previous.position+' · ' : '';
    parts.push('Previous best: '+rank+bestTime.toFixed(2)+'s');
    const delta=result.elapsed-bestTime;
    const rounded=Math.abs(delta).toFixed(2);
    parts.push(rounded==='0.00' ? 'Same time' : rounded+'s '+(delta<0?'faster':'slower'));
  } else {
    parts.push('First finish');
  }
  if (earned.personalBest) parts.push('NEW BEST');
  return parts.join(' · ');
}
