-- 3ds Max 2018. Keep both .dat files next to this loader. Creates a separate editable assembly.
-- The six face names refer to the unrotated shell. The opening follows world Z.
global TurmalinPanel
try (destroyDialog TurmalinPanel) catch ()
(
 local tmPath = (getFilenamePath (getSourceFileName())) + "Turmalin.dat"
 local tmAddition = (getFilenamePath (getSourceFileName())) + "Additions.dat"
 fileIn (pathConfig.appendPath (getFilenamePath (getSourceFileName())) "TurmalinCore.ms")
 if (getNodeByName "TM_Shell" exact:true) == undefined do
 (
  undo "Add Turmalin" on with animate off with redraw off (mosaicTMBuild tmPath)
 )
 if (getNodeByName "TM_Relic_0" exact:true) == undefined do
 (
  undo "Add Turmalin center hatches" on with animate off with redraw off (mosaicTMBuild tmAddition)
 )
)
rollout TurmalinPanel "Turmalin | 8 m" width:300
(
 local sides = #("West","East","Base","Crown","North","South")
 dropdownlist pick "Original face" items:#("West  -X","East  +X","Base  -Z","Crown  +Z","North  +Y","South  -Y","All faces") selection:6
 button trapB "Trapper seal" width:264
 button sealedB "Center only" width:264
 button safeB "Walkable     |     top + bottom" width:264
 button guardB "Drop     |     top only" width:264
 label note "Rotate TM_Shell, then apply again." align:#center
 fn readVec node key =
 (
  local a = filterString ((getUserProp node key) as string) "[], "
  [(a[1] as float),(a[2] as float),(a[3] as float)]
 )
 fn setMode mode =
 (
  local rootPart = getNodeByName "TM_Shell" exact:true
  if rootPart == undefined do throw "TM_Shell missing."
  undo "Turmalin hatches" on with animate off
  (
   for piece in rootPart.children where piece.name != "TM_Inlays" do
   (
    local fields = filterString piece.name "_"
    if fields.count == 4 and (pick.selection == 7 or (findItem sides fields[2]) == pick.selection) do
    (
     local homePos = readVec piece "tmHome"
     local motionVec = readVec piece "tmSlide"
     local heightZ = (homePos * rootPart.transform).z - rootPart.pos.z
     local upright = abs heightZ > 1.5 and abs heightZ < 3.4
     local opened = upright and (mode == 1 or (mode == 2 and heightZ > 0))
     local tmPose = homePos
     if fields[3] == "Center" then
     (
      if mode == 3 do tmPose = homePos - motionVec
     )
     else if opened do tmPose = homePos + motionVec
     piece.pos = tmPose * rootPart.transform
    )
   )
  )
  redrawViews()
 )
 on trapB pressed do setMode 3
 on sealedB pressed do setMode 0
 on safeB pressed do setMode 1
 on guardB pressed do setMode 2
)
createDialog TurmalinPanel
