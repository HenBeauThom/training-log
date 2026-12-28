"use strict";
/* The built-in exercises, by main muscle. The letter after | is the equipment (see EQUIP); w also means bodyweight, |warm a timed warm-up, and |pre and |post a stretch.
   One is copied into a person's own list the first time they pick it. Its id is made from its name, so never rename one. */
const EQUIP = { b: "Barbell", d: "Dumbbell", m: "Machine", c: "Cable", w: "Bodyweight", k: "Kettlebell", r: "Band", o: "Other" };
const slug = n => n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const CATALOG = {};
for (const [m, text] of Object.entries({
  Chest: `Bench press|b, Incline bench press|b, Decline bench press|b, Wide-grip bench press|b, Bench press (Smith machine)|m, Incline bench press (Smith machine)|m,
    Dumbbell bench press|d, Incline dumbbell press|d, Decline dumbbell press|d, Dumbbell floor press|d, Dumbbell squeeze press|d, Flys|d, Incline flys|d, Dumbbell pullover|d,
    Chest press machine|m, Incline chest press machine|m, Pec deck|m, Cable crossover|c, Low cable fly|c, Cable chest press|c, Landmine press|b,
    Push-ups|w, Incline push-ups|w, Decline push-ups|w, Wide push-ups|w, Knee push-ups|w, Chest dips|w, Banded push-ups|r`,
  Back: `Pull-ups|w, Chin-ups|w, Neutral-grip pull-ups|w, Assisted pull-ups|m, Inverted row|w, Lat pull-down|c, Close-grip lat pull-down|c, Underhand lat pull-down|c, Single-arm lat pull-down|c, Lat pull-down machine|m,
    Seated row|c, Wide-grip seated row|c, Single-arm cable row|c, Row machine|m, Chest-supported row|d, Barbell row|b, Underhand barbell row|b, Pendlay row|b, Dumbbell row|d, Renegade row|d, Kettlebell row|k,
    T-bar row|b, Deadlift|b, Rack pull|b, Trap bar deadlift|o, Straight-arm pull-down|c, Shrugs|d, Barbell shrugs|b, Back extension|w, Back extension machine|m, Superman|w, Banded row|r, Banded lat pull-down|r`,
  Shoulders: `Military press|b, Overhead press|b, Push press|b, Seated barbell press|b, Dumbbell shoulder press|d, Seated dumbbell shoulder press|d, Arnold press|d, Shoulder press machine|m, Shoulder press (Smith machine)|m, Kettlebell press|k,
    Lateral raises|d, Cable lateral raise|c, Lateral raise machine|m, Front raises|d, Cable front raise|c, Plate front raise|o, Rear delt machine|m, Rear delt fly|d, Cable rear delt fly|c, Face pulls|c, Upright row|b, Dumbbell upright row|d,
    Pike push-ups|w, Handstand push-ups|w, Band pull-apart|r, Cable external rotation|c, Kettlebell halo|k`,
  Biceps: `Seated bicep curls|d, Standing dumbbell curl|d, Hammer curls|d, Incline dumbbell curl|d, Concentration curl|d, Spider curl|d, Zottman curl|d, Barbell curl|b, EZ-bar curl|b, Preacher curl|b, Reverse curl|b,
    Cable curl|c, Rope hammer curl|c, Overhead cable curl|c, Bicep curl machine|m, Preacher curl machine|m, Banded curl|r, Wrist curl|d`,
  Triceps: `Dips|w, Assisted dips|m, Bench dips|w, Dip machine|m, Tricep extensions|d, Overhead dumbbell extension|d, Dumbbell kickback|d, Skull crushers|b, Close-grip bench press|b, Tricep push-down|c, Rope push-down|c, Single-arm push-down|c,
    Overhead cable extension|c, Tricep extension machine|m, Diamond push-ups|w, Banded push-down|r`,
  Quads: `Angled leg press|m, Seated leg press|m, Single-leg press|m, Leg extension|m, Single-leg extension|m, Back squat|b, Front squat|b, Box squat|b, Overhead squat|b, Pause squat|b, Squat (Smith machine)|m, Hack squat|m, Pendulum squat|m, Belt squat|m,
    Goblet squat|k, Dumbbell squat|d, Bodyweight squat|w, Jump squat|w, Pistol squat|w, Sissy squat|w, Wall sit|w, Walking lunges|d, Barbell lunge|b, Reverse lunge|d, Lateral lunge|d, Bodyweight lunge|w, Bulgarian split squat|d, Split squat|d, Step-ups|d, Box jump|w, Sled push|o`,
  Hamstrings: `Leg curl|m, Seated leg curl|m, Lying leg curl|m, Standing leg curl|m, Nordic curl|w, Swiss ball leg curl|o, Romanian deadlift|b, Dumbbell Romanian deadlift|d, Single-leg Romanian deadlift|d, Stiff-leg deadlift|b, Dumbbell stiff-leg deadlift|d, Good mornings|b, Glute-ham raise|w, Banded leg curl|r`,
  Glutes: `Glute bridge|b, Bodyweight glute bridge|w, Single-leg glute bridge|w, Hip thrust|b, Single-leg hip thrust|w, Hip thrust machine|m, Hip abduction|m, Hip adduction|m, Cable hip abduction|c, Cable kickback|c, Glute kickback machine|m, Donkey kicks|w, Clamshells|r, Banded side walk|r, Sumo deadlift|b, Sumo squat|d, Cable pull-through|c, Kettlebell swing|k, Reverse hyperextension|m, Curtsy lunge|d`,
  Calves: `Standing calf raise|m, Seated calf raise|m, Calf press|m, Dumbbell calf raise|d, Barbell calf raise|b, Calf raise (Smith machine)|m, Bodyweight calf raise|w, Single-leg calf raise|w, Tibialis raise|w`,
  Core: `Plank|w, Side plank|w, Hanging leg raise|w, Hanging knee raise|w, Lying leg raise|w, Captain's chair knee raise|w, Crunches|w, Bicycle crunch|w, Reverse crunch|w, Decline crunch|w, Sit-ups|w, V-ups|w, Dead bug|w, Bird dog|w, Hollow hold|w, Flutter kicks|w, Mountain climbers|w, Toes to bar|w,
    Cable crunch|c, Ab crunch machine|m, Cable woodchop|c, Pallof press|c, Ab wheel|w, Russian twist|o, Torso rotation machine|m, Dumbbell side bend|d`,
  Other: `Power clean|b, Clean and jerk|b, Clean and press|b, Snatch|b, Kettlebell clean|k, Kettlebell snatch|k, Dumbbell snatch|d, Turkish get-up|k, Thrusters|b, Dumbbell thrusters|d, Farmer's carry|d, Burpees|w, Battle ropes|o, Ball slams|o, Wall balls|o, Tyre flip|o, Bear crawl|w, Skipping|o|warm,
    Running machine|m|warm, Elliptical machine|m|warm, Rowing machine|m|warm, Exercise bike|m|warm, Air bike|m|warm, Stair climber|m|warm, Ski machine|m|warm, Pre-workout stretch|w|pre, Post-workout stretch|w|post`
})) for (const item of text.split(",")) {
  const [n, q, warm] = item.trim().split("|");
  CATALOG[slug(n)] = { n, m, bw: q === "w" || !!warm, q };
  if (warm) Object.assign(CATALOG[slug(n)], { min: true, warm: true });      // logged in minutes, and goes first in a session
  if (warm === "pre" || warm === "post") CATALOG[slug(n)].stretch = warm;    // only a countdown; post goes last
}
/* Other words people search for */
const ALSO = { "pre-workout-stretch": "stretching mobility", "post-workout-stretch": "stretching cool down cooldown", skipping: "jump rope", "running-machine": "treadmill jogging walking", "elliptical-machine": "cross trainer", "rowing-machine": "rower erg", "exercise-bike": "spin stationary cycling", "air-bike": "assault fan cycling", "stair-climber": "stairmaster stepper steps", "ski-machine": "skierg erg" };
