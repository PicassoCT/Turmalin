    fn tm52Stats n =
    (
        local tmp=undefined
        local result
        try
        (
            tmp=snapshotAsMesh n
            if tmp.numfaces == 0 do throw ("Surface produced no faces on "+n.name+". Source cage was not collapsed.")
            local center=[0,0,0]
            for i=1 to tmp.numverts do center += getVert tmp i
            center /= tmp.numverts
            local volume=0.0
            for i=1 to tmp.numfaces do
            (
                local f=getFace tmp i
                local a=(getVert tmp (f.x as integer))-center
                local b=(getVert tmp (f.y as integer))-center
                local c=(getVert tmp (f.z as integer))-center
                volume += dot a (cross b c)
            )
            local openEdges=meshop.getOpenEdges tmp
            result=#(openEdges.numberSet,tmp.numfaces,volume/6.0)
            delete tmp
        )
        catch
        (
            local err=getCurrentException()
            if tmp != undefined do try(delete tmp)catch()
            throw()
        )
        result
    )

    fn tm52Orient n =
    (

        -- Autodesk documents that Normal.Unify needs mesh input. This live
        -- pass-through modifier guarantees that while preserving every cage.
        local evaluatedMesh=Mesh_Select()
        evaluatedMesh.name="TM52 Mesh evaluation"
        addModifier n evaluatedMesh
        local normal=NormalModifier unify:true flip:false
        normal.name="TM52 Outward normals"
        addModifier n normal
        local stats=tm52Stats n
        if stats[3] < 0 do
        (
            normal.flip=true
            stats=tm52Stats n
        )
        setUserProp n "Turmalin_native_open_edges" stats[1]
        setUserProp n "Turmalin_native_triangles" stats[2]
        setUserProp n "Turmalin_native_signed_volume" stats[3]
        stats[2]
    )
-- 3ds Max 2018. Keep the ring and rail knots coincident when editing.
fn mosaicTMCages dataDir assetNames =
(
    local original = selection as array
    local created = #(), layersMade = #(), stream = undefined
    local triTotal = 0
    try
    (
        for asset in assetNames do
        (
            local layerName = "TM52_" + asset
            if (LayerManager.getLayerFromName layerName) != undefined do throw ("Layer already present " + layerName)
            local targetLayer = LayerManager.newLayerFromName layerName
            if targetLayer == undefined do throw ("Cannot make layer " + layerName)
            append layersMade layerName
            local filePath = dataDir + asset + ".dat"
            format "Opening Turmalin cage %\n" filePath
            stream = openFile filePath mode:"r"
            if stream == undefined do throw ("Missing file " + filePath)
            if (readLine stream) != "TM_CAGE_1" do throw "Bad cage header"
            local total = (readLine stream) as integer
            if total < 1 or total > 200 do throw "Invalid part count"
            for k = 1 to total do
            (
                local label = readLine stream
                if (getNodeByName label exact:true) != undefined do throw ("Name in use " + label)
                local rgb = filterString (readLine stream) " "
                local pigment = color (rgb[1] as integer) (rgb[2] as integer) (rgb[3] as integer)
                local curves = (readLine stream) as integer
                if curves < 3 or curves > 256 do throw ("Invalid spline count on " + label)
                local obj = splineShape name:label
                append created obj
                targetLayer.addNode obj
                obj.transform = matrix3 1
                for c = 1 to curves do
                (
                    local row = filterString (readLine stream) " "
                    local npt = row[2] as integer
                    if row.count != 2 + 3*npt do throw ("Malformed curve on " + label)
                    addNewSpline obj
                    local si = numSplines obj
                    for j = 1 to npt do
                    (
                        local jj = 3*j
                        local v = [(row[jj] as float),(row[jj+1] as float),(row[jj+2] as float)]
                        addKnot obj si #corner #line v
                    )
                    if row[1] == "1" do close obj si
                )
                updateShape obj
                obj.steps = 0
                obj.optimize = false
                obj.adaptive = false
                local surf = Surface threshold:0.00001 steps:0
                surf.name = "TM52 Live Surface"
                addModifier obj surf
                obj.material = standardMaterial name:(label+"_Finish") diffuse:pigment twoSided:true selfIllumAmount:(rgb[4] as integer)
                obj.wirecolor = pigment
                setUserProp obj "TurmalinAsset" asset
                setUserProp obj "TurmalinEdit" "Edit base splines with Area Selection to move coincident knots together."
                local tris = tm52Orient obj
                if tris < 1 do throw ("Empty live surface on " + label)
                triTotal += tris
                centerPivot obj
            )
            close stream
            stream = undefined
        )
        clearSelection()
        if original.count > 0 do select original
        format "Turmalin verified % live cages, % triangles\n" created.count triTotal
        triTotal
    )
    catch
    (
        if stream != undefined do try (close stream) catch ()
        for i = created.count to 1 by -1 where (isValidNode created[i]) do delete created[i]
        for layerName in layersMade do try (LayerManager.deleteLayerByName layerName) catch ()
        clearSelection()
        if original.count > 0 do select original
        throw()
    )
)
