-- 3ds Max 2018. A single cell is a layer. Instance the Surface stacks,
-- never the layer transforms. Edit a master to propagate a shell change.
fn tmCradleBuild folder =
(
    if objects.count != 0 do throw "Open an empty Max scene for the cradle."
    local stream = openFile (folder+"Cradle.dat") mode:"r"
    if stream == undefined do throw "Cradle.dat missing"
    local mats = #(), keys = #(), bases = #(), used = #{}
    local mapHome = folder + "maps\\"
    if not doesFileExist (mapHome+"idol.jpg") do mapHome = folder + "..\\..\\Turmalin\\dist\\"
    local countMade = 0
    try
    (
        if readLine stream != "TM_CRADLE_1" do throw "Unknown shape format"
        local baseCount = (readLine stream) as integer
        if baseCount < 1 or baseCount > 128 do throw "Invalid master count"
        with redraw off
        (
            for b = 1 to baseCount do
            (
                local label = readLine stream
                local info = filterString (readLine stream) " "
                local key = info[1]
                local idx = findItem keys key
                if idx == 0 do
                (
                    local rgb = color (info[2] as integer) (info[3] as integer) (info[4] as integer)
                    local finish = standardMaterial name:("TC_"+key) diffuse:rgb twoSided:true
                    finish.opacity = info[6] as integer
                    finish.selfIllumAmount = info[5] as integer
                    finish.specularLevel = if finish.opacity < 100 then 97 else 53
                    finish.glossiness = if finish.opacity < 100 then 74 else 36
                    if info[7] != "clear" do
                    (
                        local path = mapHome+info[7]
                        if not doesFileExist (path+".jpg") do throw ("Missing material "+path)
                        local tex = bitmapTexture filename:(path+".jpg")
                        local bump = bitmapTexture filename:(path+"-normal.jpg")
                        local tile = info[8] as integer
                        if tile >= 0 do
                        (
                            for bitmapMap in #(tex,bump) do
                            (
                                bitmapMap.clipW = 0.238
                                bitmapMap.clipH = 0.238
                                bitmapMap.clipU = 0.006 + 0.25 * (mod tile 4)
                                bitmapMap.clipV = 0.006 + 0.25 * (floor (tile/4.0))
                                bitmapMap.apply = true
                            )
                        )
                        finish.diffuseMap = tex
                        finish.diffuseMapAmount = if tile < 0 then 87 else 59
                        local relief = Normal_Bump()
                        relief.normal_map = bump
                        finish.bumpMap = relief
                        finish.bumpMapAmount = 64
                    )
                    append keys key
                    append mats finish
                    idx = keys.count
                )
                local obj = splineShape name:("TC_master_"+label)
                append bases obj
                local curves = (readLine stream) as integer
                if curves < 3 or curves > 200 do throw ("Malformed cage "+label)
                local linear = info[9]=="1"
                for c=1 to curves do
                (
                    local row = filterString (readLine stream) " "
                    local n = row[2] as integer
                    if row.count != 2+3*n do throw ("Corrupt curve "+label)
                    addNewSpline obj
                    for j=1 to n do
                    (
                        local a = 3*j
                        local v = [(row[a] as float),(row[a+1] as float),(row[a+2] as float)]
                        if linear then addKnot obj c #corner #line v else addKnot obj c #smooth #curve v
                    )
                    if row[1]=="1" do close obj c
                )
                updateShape obj
                obj.steps = 0
                obj.optimize = false
                obj.adaptive = false
                local surfaceMod = Surface threshold:0.00001 steps:0
                surfaceMod.name = "Cradle live Surface"
                addModifier obj surfaceMod
                if info[7] != "clear" do
                (
                    local uv = UVWMap maptype:4
                    uv.name = "Cradle fitted UV"
                    addModifier obj uv
                )
                obj.material = mats[idx]
                obj.wirecolor = mats[idx].diffuse
            )
            local total = (readLine stream) as integer
            if total < baseCount or total > 1000 do throw "Unexpected placement count"
            for i = 1 to total do
            (
                local row = filterString (readLine stream) " "
                if row.count != 15 do throw "Bad basis"
                local index = row[1] as integer
                local node = bases[index]
                if used[index] then node = instance node else used[index] = true
                node.name = row[2]
                local layerName = "Cradle_"+row[3]
                local targetLayer = LayerManager.getLayerFromName layerName
                if targetLayer == undefined do targetLayer = LayerManager.newLayerFromName layerName
                targetLayer.addNode node
                local basis = for k=4 to 13 by 3 collect [(row[k] as float),(row[k+1] as float),(row[k+2] as float)]
                node.transform = matrix3 basis[1] basis[2] basis[3] basis[4]
                countMade += 1
            )
            if used.numberSet != bases.count do throw "Unplaced master"
        )
        close stream
        stream = undefined
        clearSelection()
        countMade
    )
    catch
    (
        if stream != undefined do close stream
        throw()
    )
)
