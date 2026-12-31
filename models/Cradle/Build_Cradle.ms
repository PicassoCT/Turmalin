-- Standalone loader. Use an empty scene. Save a numbered copy when ready.
(
    local folder = getFilenamePath (getSourceFileName())
    fileIn (folder+"Cradle.ms")
    undo "Build Turmalin Cradle" on (tmCradleBuild folder)
    max zoomext sel all
)
