"use strict";
/* Start: load the family record and open the right screen. */
load(); Pwa.note();
/* a game new in this version (Sudoku Nhí in 0.3.0) is switched on once for every child; parents can switch it off */
{
  const known = Array.isArray(FAM.knownGames) ? FAM.knownGames : ["conhi", "kana-nhi"];
  const fresh = CATALOG.GAMES.map(g => g.id).filter(id => !known.includes(id));
  if (fresh.length || !Array.isArray(FAM.knownGames)) { for (const c of FAM.children) for (const id of fresh) if (!c.games.includes(id) && !(CATALOG.get(id) || {}).optIn) c.games.push(id); FAM.knownGames = CATALOG.GAMES.map(g => g.id); save(); }
}
if (!FAM.pin || !FAM.children.length) Screens.openWelcome(); else Screens.openWho();
if (Account.linkError) Screens.linkFailed(Account.linkError);
