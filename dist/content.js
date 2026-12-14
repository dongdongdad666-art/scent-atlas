/* Each landscape is an independent record shared by the story, viewer and finder. */
window.SCENTS = [
  {
    id:'rain', time:'04:17', cn:'雨后', en:'After the Rain', tone:'#192e25', place:['雾林','Forest'],
    title:['Somewhere,','after the rain.'],
    poem:['把一片雨后的森林，留在身上。','A rain-soaked forest, held close.'],
    family:['清新木质调','Green woods'], feel:['清冽 · 湿润 · 温暖','Bright · dewy · warm'],
    mood:['安静下来，听雨滴落','Stillness after the rain'],
    description:['雨刚停，佛手柑的清苦穿过薄雾。脚下的苔藓含着水，渐渐地，雪松在皮肤上透出一层干燥的暖意。','Rain has just stopped. Bitter citrus cuts through the mist. Moss holds water underfoot, then the dry warmth of cedar gathers on skin.'],
    scene:['forest','moss','cedar'], gesture:['拨开薄雾','Part the mist'], object:'clearing',
    chapters:[
      {cn:'佛手柑',en:'Bergamot',sub:['清冽柑橘','Cool citrus'],title:['雨，刚停。','The rain lifts.'],body:['一滴水沿着叶尖落下。\n佛手柑划开清晨的薄雾。','A drop falls from a leaf.\nBergamot cuts through the morning haze.'],fact:['轻轻拧开绿色果皮，最先闻到的是清凉，随后才是果汁的微酸与一丝茶香。','Twist the green peel. A cool opening gives way to tart juice and a trace of tea.']},
      {cn:'苔藓',en:'Moss',sub:['湿润绿意','Damp green'],title:['再往深处。','Into the green.'],body:['脚步放轻，靠近湿润的苔藓。\n绿色的气息慢慢漫过皮肤。','Step softly towards the moss.\nGreen gathers quietly on your skin.'],fact:['像雨水渗入树根旁的泥土，湿润而略带苦意。它让明亮的果香慢下来。','Dark, slightly bitter green. Like rain seeping into earth, it softens the brilliance of citrus.']},
      {cn:'雪松',en:'Cedarwood',sub:['温暖木质','Warm woods'],title:['让时间停留。','What remains.'],body:['一线光穿过树冠。\n走出很远，衣角仍带着森林。','A shaft of light slips through the canopy.\nFar from the trail, the forest lingers.'],fact:['细密的木纹，刚削过的铅笔，傍晚被太阳晒过的树干。雪松把林间的潮意收进干暖的尾调。','Pencil shavings and sun-warmed bark. The dampness of the woods settles into a dry, intimate trail.']}
    ]
  },
  {
    id:'coast',time:'06:32',cn:'潮汐',en:'Where the Sea Begins',tone:'#192e37',place:['海岸','Coast'],
    title:['Where the','sea begins.'],poem:['让退潮后的风，停在衣领。','A breath of the tide caught in your collar.'],
    family:['海洋芳香调','Marine aromatic'],feel:['咸鲜 · 清凉 · 轻透','Saline · cool · sheer'],
    mood:['放开思绪，走到海边','Space to breathe'],
    description:['天色从蓝转白，潮水在礁石上留下一圈盐。鼠尾草的凉意随风而来，最后是漂流木被阳光烘干的味道。','As night turns silver, the tide draws a line of salt on black rock. Wild sage drifts in, followed by sun-dried wood.'],
    scene:['coast','sage','wood'],gesture:['唤起海风','Stir the breeze'],object:'coast',
    chapters:[
      {cn:'海盐',en:'Sea salt',sub:['清透矿物','Mineral air'],title:['潮水退去。','The tide turns.'],body:['海面浮起第一道白光。\n风把细小的盐粒留在唇边。','Silver gathers on the water.\nThe wind leaves salt on your lips.'],fact:['像海水干在皮肤上留下一道细白的线。清透的矿物气息，让空气有了咸味。','A fine white line on sun-dried skin. A cool mineral accord gives the air its salinity.']},
      {cn:'鼠尾草',en:'Sage',sub:['凉爽草本','Aromatic leaves'],title:['风穿过叶背。','A cooler breeze.'],body:['指尖拂过银绿的绒毛。\n海崖上，草本的气息微微发凉。','Fingers graze silver leaves.\nA herbaceous breeze rises from the cliffs.'],fact:['揉开柔软叶片，先闻到微苦的绿意，再是一点透亮的辛香，像海边清凉的风。','Crushed leaves release a slightly bitter green note, followed by a cool, piercing spice.']},
      {cn:'浮木',en:'Driftwood',sub:['轻柔木质','Weathered wood'],title:['留在岸上。','Left on the shore.'],body:['潮水带走了棱角。\n浮木的缝隙里，还有海的回声。','Water wears away the edges.\nThe grain still holds an echo of the sea.'],fact:['被盐水洗淡的木头，闻起来很轻。日晒留下的干爽气息，慢慢贴近皮肤。','Wood bleached by brine and softened by weather. Dry warmth settles close to the skin.']}
    ]
  },
  {
    id:'sand',time:'19:08',cn:'余温',en:'The Last Light',tone:'#402319',place:['沙丘','Dunes'],
    title:['A trace of','the last light.'],poem:['黄昏走远，沙仍留着太阳的温度。','Dusk has passed. The sand still holds the sun.'],
    family:['琥珀木质调','Amber woods'],feel:['微辛 · 柔粉 · 绵暖','Spiced · powdery · warm'],
    mood:['慢下来，留住最后一束光','The comfort of fading light'],
    description:['落日把沙脊照成赤金色。粉红胡椒短促地跳动，鸢尾铺开一层柔软的粉雾，檀香把白昼的温度慢慢还给夜晚。','The ridgeline turns to copper. Pink pepper sparks, iris unfolds like powder, and sandalwood releases the warmth of the day.'],
    scene:['sand','iris','santal'],gesture:['掠起细沙','Lift the sand'],object:'sand',
    chapters:[
      {cn:'粉红胡椒',en:'Pink pepper',sub:['轻盈辛香','Bright spice'],title:['日光将尽。','The last spark.'],body:['一阵风擦过发烫的沙脊。\n细碎的辛香，在空气里迸开。','Wind brushes a sun-hot ridge.\nA bright spice breaks into the air.'],fact:['一颗果实在掌心裂开。干净的辛辣里透着红色浆果的甜，短暂，却格外清楚。','A small berry cracks in the palm. A fleeting red-fruit sweetness brightens the dry spice.']},
      {cn:'鸢尾',en:'Iris',sub:['柔和粉质','Soft powder'],title:['影子渐长。','Shadows lengthen.'],body:['山脊一点点褪成紫色。\n柔软的粉雾，落在手腕内侧。','The distant ridge turns violet.\nA soft powder settles on your wrist.'],fact:['鸢尾的粉感让人想起细软的绒面。微凉的根茎气息，恰好接住胡椒散去的热。','A cool, root-like note with the texture of brushed suede. It catches the last heat of the pepper.']},
      {cn:'檀香',en:'Sandalwood',sub:['醇厚木质','Creamy woods'],title:['夜色里的暖。','Warm after dark.'],body:['把手埋进沙里。\n天已经暗了，白昼还在。','Sink your hand into the sand.\nNight has fallen. Daylight remains.'],fact:['柔滑的木香透着一丝奶意，像余晖被包在木纹深处，夜越深，越贴近皮肤。','Smooth, almost milky wood holds a trace of sunlight deep in its grain. A close and quiet finish.']}
    ]
  }
];
