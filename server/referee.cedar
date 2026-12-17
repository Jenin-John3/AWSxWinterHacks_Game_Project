// A seat in a private match is bound to a WebSocket by the server.
permit(principal is Player, action == Action::"join", resource is Match)
when { !principal.member && resource.lobby && resource.duel && resource.seats < resource.capacity };

permit(principal is Player, action == Action::"ready", resource is Match)
when { principal.member && resource.lobby };

permit(principal is Player, action == Action::"fire", resource is Match)
when { principal.member && principal.active && resource.live && principal.loaded && principal.cycled };

permit(principal is Player, action == Action::"reload", resource is Match)
when { principal.member && principal.active && resource.live && principal.partial && !principal.loading };

permit(principal is Player, action == Action::"pulse", resource is Match)
when { principal.member && principal.active && resource.live && principal.charged };

// Only a server-accepted shot may enter the scoring step.
permit(principal is Player, action == Action::"tag", resource is Match)
when { principal.member && principal.active && resource.live && context.shot && context.onTarget };

forbid(principal, action == Action::"tag", resource)
when { context.protected };

permit(principal is Player, action == Action::"rematch", resource is Match)
when { principal.member && resource.finished };
