-- Fixed cube constructor shared by Bridgehead and the manual loader.
 fn mosaicTMVector stream =
 (
  local row = filterString (readLine stream) " "
  [(row[1] as float),(row[2] as float),(row[3] as float)]
 )
 fn mosaicTMBuild path =
 (
  local stream = openFile path mode:"r"
  if stream == undefined do throw "Keep Turmalin.dat next to Turmalin.ms."
  local created = #()
  try
  (
   local signature = readLine stream
   local extending = signature == "TURMALIN_2"
   if not extending and signature != "TURMALIN_1" do throw "Wrong cube data file."
   local total = (readLine stream) as integer
   if total != (if extending then 16 else 50) do throw "Incomplete assembly."
   local palette = #((color 50 62 77),(color 125 153 169),(color 206 138 58),(color 65 241 229),(color 22 32 45))
   local alloy = multiMaterial numsubs:5 name:"Turmalin"
   for k = 1 to 5 do alloy[k] = standardMaterial diffuse:palette[k] selfIllumAmount:(if k == 4 then 80 else 0)
   local rootPart = if extending then (getNodeByName "TM_Shell" exact:true) else undefined
   if extending and rootPart == undefined do throw "Missing TM_Shell"
   for k = 1 to total do
   (
    local label = readLine stream
    if (getNodeByName label exact:true) != undefined do throw ("Duplicate node " + label)
    local homePos = mosaicTMVector stream
    local motionVec = mosaicTMVector stream
    local counts = filterString (readLine stream) " "
    local nv = counts[1] as integer
    local nf = counts[2] as integer
    local verts = for j = 1 to nv collect (mosaicTMVector stream)
    local tris = #()
    local attribs = #()
    for j = 1 to nf do
    (
     local row = filterString (readLine stream) " "
     append tris [(row[1] as integer),(row[2] as integer),(row[3] as integer)]
     append attribs row
    )
    local piece = mesh vertices:verts faces:tris
    append created piece
    piece.name = label
    setUserProp piece "TurmalinBuild" 1
    for j = 1 to nf do
    (
     local row = attribs[j]
     setFaceMatID piece j (row[4] as integer)
     setFaceSmoothGroup piece j 0
     for e = 1 to 3 do setEdgeVis piece j e (row[4+e] == "1")
    )
    update piece
    convertToPoly piece
    piece.material = if extending then rootPart.material else alloy
    piece.wirecolor = if k == 1 then palette[1] else palette[3]
    if k == 1 and not extending then
    (
     rootPart = piece
     rootPart.pos = [10,0,4]
    )
    else
    (
     piece.parent = rootPart
     piece.transform = (transMatrix homePos) * rootPart.transform
     setUserProp piece "tmHome" (homePos as string)
     setUserProp piece "tmSlide" (motionVec as string)
    )
   )
   close stream
   true
  )
  catch
  (
   local why = getCurrentException()
   try (close stream) catch ()
   for i = created.count to 1 by -1 where (isValidNode created[i]) do delete created[i]
   throw()
  )
 )
