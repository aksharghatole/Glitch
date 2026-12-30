// Pure results presentation; recording and payouts remain in the activity engine.
export function activitySummary(result, earned, previous, race=false) {
  const validFinish = result?.success === true &&
    Number.isFinite(result.elapsed) && result.elapsed > 0;
  const validReward = Number.isFinite(earned?.reward) && earned.reward >= 0;
  const validPlace = !race || (Number.isInteger(earned?.position) && earned.position >= 1 && earned.position <= 4);
  if (!validFinish || !validReward || !validPlace) return result?.reason || 'INCOMPLETE';

  const parts=[result.elapsed.toFixed(2)+'s', '+$'+earned.reward];
  const validPreviousRace = !race || (
    previous && typeof previous === 'object' && !Array.isArray(previous) &&
    Number.isInteger(previous.position) && previous.position >= 1 && previous.position <= 4 &&
    Number.isFinite(previous.elapsed) && previous.elapsed > 0
  );
  const bestTime = race ? (validPreviousRace ? previous.elapsed : null) : previous;
  if (Number.isFinite(bestTime) && bestTime>0) {
    const rank=race ? 'P'+previous.position+' · ' : '';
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
