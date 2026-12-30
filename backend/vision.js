// macOS JavaScript for Automation. Consume image bytes from stdin only.
// No shell expansion, AppleEvents, files or network are used for the image.
ObjC.import('Vision')
ObjC.import('Foundation')
ObjC.import('ImageIO')
function run() {
  const bytes=$.NSFileHandle.fileHandleWithStandardInput.readDataToEndOfFile
  try {
    const image=$.CGImageSourceCreateWithData(bytes,null)
    if(!image || !$.CGImageSourceGetCount(image)) return 'null'
    const props=ObjC.deepUnwrap(ObjC.castRefToObject($.CGImageSourceCopyPropertiesAtIndex(image,0,null)))
    if(!(props.PixelWidth>0&&props.PixelHeight>0&&props.PixelWidth<=2100&&props.PixelHeight<=2100))return 'null'
    const handler=$.VNImageRequestHandler.alloc.initWithDataOptions(bytes,$.NSDictionary.alloc.init)
    const request=$.VNRecognizeTextRequest.alloc.init
    request.recognitionLevel=0
    // In the Latin-first mode Vision can drop whole Chinese lines, including unit labels.
    request.recognitionLanguages=$(['zh-Hans','en-US'])
    request.usesLanguageCorrection=true
    if(!handler.performRequestsError($([request]),Ref()))return 'null'
    const boxes=[]
    // Vision measures rectangles up from the lower left. The photo canvas
    // and table reader instead count down from the top of the submitted crop.
    const unit=value=>Math.min(1,Math.max(0,Number(value)))
    for(let i=0;i<request.results.count && i<120;i++){
      const observation=request.results.objectAtIndex(i)
      const best=observation.topCandidates(1).firstObject
      if(best){
        const line=ObjC.unwrap(best.string).slice(0,500).trim()
        if(!line||/^[()（）]$/.test(line))continue
        const rect=observation.boundingBox
        const x=unit(rect.origin.x), y=unit(1-rect.origin.y-rect.size.height)
        const w=unit(rect.origin.x+rect.size.width)-x, h=unit(1-rect.origin.y)-y
        boxes.push({text:line,x,y,w,h})
      }
    }
    return JSON.stringify(boxes)
  } catch (_) {return 'null'}
}
