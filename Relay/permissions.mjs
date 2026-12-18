// The principal and resource below come from the authenticated socket and
// server state. Clients never supply Cedar entities, policies or context.
const staticPolicies = {
  'own-seat': 'permit(principal, action == Action::"Drive", resource) when { principal.player && principal.seat == resource.seat };',
  'ringside-only': 'forbid(principal, action in [Action::"Drive", Action::"Ready", Action::"Edit", Action::"Rematch", Action::"Start"], resource) when { !principal.player };',
  'bell': 'forbid(principal, action == Action::"Drive", resource) when { !context.live || context.paused };',
  'protect-recovery': 'forbid(principal, action == Action::"Drive", resource) when { context.attack && (context.down || (context.held && !context.escape)) };',
  'fight-card': 'permit(principal, action in [Action::"Ready", Action::"Edit"], resource) when { principal.player && principal.seat == resource.seat && context.waiting };',
  'ring-bell': 'permit(principal, action == Action::"Start", resource) when { principal.seat == 0 && context.waiting && context.paired && !context.paused };',
  'both-vote': 'permit(principal, action == Action::"Rematch", resource) when { principal.player && context.done && !context.paused };',
  'crowd': 'permit(principal, action == Action::"Cheer", resource) when { !principal.player && context.live && !context.paused };',
  'crowd-throw': 'permit(principal, action == Action::"Snowball", resource) when { !principal.player && context.live && !context.paused && context.snowReady };',
};
const id='brrcade-match-v3';
const loaded=new WeakSet();
export function createReferee(cedar){
  if(!loaded.has(cedar)){
    const parsed=cedar.preparsePolicySet(id,{staticPolicies});
    if(parsed.type!=='success')throw new Error('Invalid Cedar policies: '+JSON.stringify(parsed.errors));
    loaded.add(cedar);
  }
  return {
    version:cedar.getCedarVersion(),
    decide(seat,action,target,context){
      const principal={type:'Member',id:seat===2?'audience':'player-'+seat};
      const resource={type:'Fighter',id:'corner-'+target};
      const result=cedar.statefulIsAuthorized({
        principal,action:{type:'Action',id:action},resource,context,
        entities:[
          {uid:principal,attrs:{player:seat===0||seat===1,seat},parents:[]},
          {uid:resource,attrs:{seat:target},parents:[]},
        ],preparsedPolicySetId:id
      });
      const d=result.response?.diagnostics;
      if(result.type!=='success' || !d || d.errors.length)return {ok:false,rule:'fail-closed'};
      return {ok:result.response.decision==='allow',rule:d.reason.sort()[0]||'default-deny'};
    }
  };
}
