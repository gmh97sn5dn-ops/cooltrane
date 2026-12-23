/* The sessions in the public repository. [position, seconds]
   Order: arrive for 30 to 60 seconds, move what the session needs, exercise from easy to strong and back, counterstretches, savasana.
   Neighbours should flow: node tests/plan.mjs reports awkward changes. */
const rest={type:'close',items:[['savasana',1200]]};
const S=(id,name,note,minutes,energy,warmup,practice)=>({id,name,note,minutes,energy,blocks:[{type:'warmup',items:warmup},{type:'practice',items:practice},rest]});
export const SESSIONS=[
 S('gentle-back-care','Gentle back care','Slow and low to the floor, for a stiff or tired back.',45,'low',
  [['constructive-rest',45],['pelvic-tilt',60],['knee-rolls',60],['cat-cow',60],['tabletop',20]],
  [['bird-dog',25],['childs-pose',45],['sphinx',45],['half-locust',20],['bridge',30],['knees-to-chest',40],['reclined-hamstring',45],['reclined-figure-four',50],['supine-twist',50]]),
 S('first-steps','First steps','Light versions of the classic positions. You need a wall, a block and a cushion.',40,'low',
  [['constructive-rest',45],['pelvic-tilt',50],['knee-rolls',50],['cat-cow',60],['tabletop',20]],
  [['kneeling-plank',20],['low-cobra',25],['childs-pose',40],['wall-dog',40],['half-chair',25],['kickstand-tree',30],['supported-triangle',30],['supported-side-bend',35],['supported-bridge',60],['knees-to-chest',40]]),
 S('shoulders-and-neck','Shoulders after desk work','Loosens the neck, shoulders, chest and upper back.',40,'medium',
  [['accomplished-seat',45],['neck-stretch',60],['shoulder-rolls',50],['seated-side-bend',30],['cat-cow',60]],
  [['thread-needle',40],['puppy',45],['low-cobra',30],['downward-dog',35],['gate',35],['childs-pose',40],['cow-face',45],['seated-twist',40],['supported-fish',60]]),
 S('hips-and-legs','Hips and hamstrings','For the day after a run, a ride or a lot of sitting.',50,'medium',
  [['accomplished-seat',45],['cat-cow',60],['low-lunge',30],['half-split',30],['walking-dog',60]],
  [['high-lunge',30],['warrior-2',35],['triangle',40],['garland',40],['lizard',45],['pigeon',60],['head-to-knee',50],['happy-baby',45],['supine-twist',45]]),
 S('open-chest','Open chest and backbends','Builds up to camel, with time to let the back settle afterwards.',55,'medium',
  [['thunderbolt',45],['shoulder-rolls',50],['cat-cow',60],['thread-needle',30],['low-lunge',30]],
  [['downward-dog',35],['cobra',30],['locust',25],['childs-pose',35],['half-camel',30],['camel',30],['gate',35],['bridge',40],['supine-twist',50],['knees-to-chest',50]]),
 S('strong-standing-flow','Strong standing flow','Warriors, balance and core. Pick this when you have energy.',60,'high',
  [['thunderbolt',40],['cat-cow',60],['tabletop',15],['bird-dog',25],['walking-dog',50],['low-lunge',25],['hip-circles',50]],
  [['chair',35],['warrior-1',35],['warrior-2',40],['side-angle',40],['tree',35],['half-lift',20],['plank',30],['downward-dog',40],['cobra',25],['bridge',40],['boat',25],['head-to-knee',45],['supine-twist',50]]),
 S('strength-and-balance','Strength and balance','The hardest one: planks, side planks and standing on one leg.',65,'high',
  [['easy-seat',40],['wrist-stretch',30],['cat-cow',60],['tabletop',15],['bird-dog',25],['walking-dog',50],['hip-circles',50]],
  [['high-lunge',30],['warrior-3',25],['half-moon',30],['goddess',40],['half-lift',20],['forearm-plank',35],['side-plank',25],['childs-pose',30],['reverse-plank',25],['boat',25],['seated-forward-fold',50],['reclined-figure-four',50]]),
 S('short-evening-wind-down','Evening wind-down','The shortest session: five minutes to arrive, ten to stretch, twenty to rest.',35,'low',
  [['constructive-rest',60],['pelvic-tilt',50],['knee-rolls',60]],
  [['bound-angle',60],['seated-twist',35],['childs-pose',50],['reclined-figure-four',45],['happy-baby',45],['supine-twist',50]]),
];
