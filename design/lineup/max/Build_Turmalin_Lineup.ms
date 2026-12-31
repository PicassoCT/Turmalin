-- Scripting > Run Script. A fresh scene gives a clear view of all twelve layers.
(
    global mosaicTMCages
    local folder = getFilenamePath (getSourceFileName())
    local castAssets = #("Human","Android","Galerta","Patron","Vesper","Thorn","Bloom","Spiral","Railgun","Rocket","Grenade","Fang","Rifleman","Sentry","Gunner","Bomber","Duelist","Bracers","Lance","Lancer","Seed","Aegis","Haste","Skyspear","Fisher","Harpoon","SentryGun")
    fileIn (folder + "TurmalinCages.ms")
    undo "Build Turmalin lineup" on
    (
        with animate off
        (
            with redraw off (mosaicTMCages folder castAssets)
        )
    )
    viewport.ZoomToBounds false [-7,-6,-1] [7,9,7]
    redrawViews()
)
