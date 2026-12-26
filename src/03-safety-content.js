// Digitized versions of Harder Contracting's two paper orientation
// checklists (the third page of that same packet — the Office
// Administration info/banking form — stays paper-only above, since it
// collects SIN and banking details that have no business living in this
// app). Both lists are grouped into sections matching the paper forms'
// layout, transcribed from the actual blank master template pages.
const EMPLOYEE_ORIENTATION_SECTIONS = [
  { name: 'Introduction', items: ['Company Safety Policies/Safety Manual', 'Job Specific Training and Hazard Assessment', 'Job Specific Hazards, Responsibilities and Safety Precautions', 'Employee right to refuse unsafe work, right to know of hazards on the work site, right to participate in health and safety activities', 'OH&S Act, Regulations and Code'] },
  { name: 'Safety Responsibilities', items: ['Worker', 'Supervisor', 'Owner/Manager'] },
  { name: 'Safe Practices/Procedures', items: ['Equipment', 'Driving'] },
  { name: 'Emergency Procedures', items: ['First Aid/location of first aid kits/fire extinguishers', 'Emergency Response Procedures and Evacuation Plans', 'Spill Response', 'Accident/Incident/Hazard/Near Miss/Health Occurrence Reporting', 'Emergency Phone 911'] },
  { name: 'General Rules', items: ['Alcohol/drugs', 'Discipline process', 'Violence/Harassment Policy/Training', 'Lockout /Tag Out Procedures', 'Vehicle operating policies'] },
  { name: 'Meetings (expectations)', items: ['Safety/Staff', 'Tailgate'] },
  { name: 'Personal Protective Equipment', items: ['Proper usage/maintenance/inspection', 'Hard hats', 'Hearing protection', 'Foot Protection', 'Eye/limb protection'] },
];
const OPERATOR_TRAINING_SECTIONS = [
  { name: 'Equipment Overview', items: ['Equipment Purpose', 'General Overview', 'Production Expectations', 'Production Requirements'] },
  { name: 'Equipment Safety', items: ['Mounting/Dismounting', 'Danger Areas', 'Safety Guards', 'Operators Compartment', 'Fire Extinguisher/Suppression', 'Radio & Communications', "Operator's Manual", 'Lockouts'] },
  { name: 'Employee Health and Safety', items: ['Specific Hazards Identified', 'First Aid Locations', 'Emergency Response', 'Job Specific PPE', 'Job Procedures Reviewed', 'Radio Checks'] },
  { name: 'Pre Start Checks', items: ['Walk Around – General', 'Tires/Tracks', 'Winch/Grapple/Attachments', 'Fluid Check Locations', 'Leaks', 'Brakes', 'Walk Around Checklist (Form)', 'Seat Belts'] },
  { name: 'Equipment Operation', items: ['Engine Start', 'Warm Up', 'Gauge Checks', 'Gauge Operations Range', 'Control Checks', 'General Operation', 'Equipment Stabilization', 'Tips and Tricks', 'Equipment Shut Down'] },
  { name: 'Equipment Servicing', items: ['Servicing Tools', 'Grease Locations', 'Track Cleaning', 'Checking for Leaks', 'Reporting', 'Cleanliness/Housekeeping', 'Waste Disposal'] },
  { name: 'Environmental Items', items: ['Company Policies', 'Watercourses', 'Operating Plans', 'Emergency Procedures', 'Forest Fire Protection'] },
];
// Whether every item across every section of a checklist has been
// checked off — used to gate submission the same way the inspection
// forms require every item answered before they'll submit.
function allChecklistItemsChecked(sections, checked) {
  return sections.every((s) => s.items.every((_, i2) => checked[`${s.name}-${i2}`]));
}

// Job-specific hazard data digitized from Harder Contracting's Job Hazard
// Analysis manual (task inventory + critical task flags per occupation).
// View-only for now on the Safety page; sign-off tracking and the invite-
// link job picker come in a later phase.
const JOB_HAZARDS = {
  buncherOperator: {
    label: 'Buncher Operator',
    tasks: [
      { task: 'Mount / dismount machine', hazards: ['Slipping, falling'], critical: true },
      { task: 'Shift inspections', hazards: ['Slipping, falling, tripping', 'Cut legs when blade is still turning', 'Exposure to Cold'], critical: false },
      { task: 'Greasing', hazards: ['Slipping, falling, tripping', 'Cut legs when blade is still turning', 'Exposure to Heat', 'Exposure to Cold', 'Pinching, Squashing'], critical: true },
      { task: 'Operating', hazards: ['Excessive noise levels', 'Fatigue', 'Ergonomics (RSI)', 'Shift Work, Night Shift', 'Production related Stress', 'Machine catching fire'], critical: true },
      { task: 'Walk machine over distance', hazards: ['Sink machine in swamp', 'Auto / truck accident', 'Tip Machine', 'Snag trees or branches with boom'], critical: true },
      { task: 'Cutting Trees', hazards: ['Sink machine in swamp', 'Tip Machine', 'Flying debris, trees falling on buncher', 'Break saw blade', 'Cut into tracks or into ground', 'Trees jabbing into side panels or cab', 'Hit standing trees with head/boom'], critical: true },
      { task: 'Fueling machine', hazards: ['Slipping, falling, tripping', 'Exposure to Cold', 'Fuel spill', 'Skin contact with diesel fuel'], critical: true },
      { task: 'Radio communications', hazards: ['Wrong directions, getting lost', 'Mis-understanding, entering no-go zones', 'Failure to communicate with workers'], critical: true },
    ],
  },
  campAttendantChainsawOperator: {
    label: 'Camp Attendant / Chainsaw Operator',
    tasks: [
      { task: 'Camp Attendant (General duties)', hazards: ['Slipping, falling, tripping', 'Fatigue', 'Excessive noise levels', 'Exposure to Cold', 'Pinching or cutting hands', 'Harassment from workers', 'Physical straining', 'Problem with wildlife', 'Insect bites / stings', 'Exposure to hazardous chemicals'], critical: false },
      { task: 'Initial Camp Setup', hazards: ['Slipping, falling, tripping', 'Falling from heights', 'Shocks', 'Physical straining', 'Exposure to Cold', 'Insect bites / stings', 'Confined space', 'Problem with wildlife', 'Pinching or cutting hands'], critical: true },
      { task: 'Working with chainsaw', hazards: ['Pinched/Cut fingers', 'Pour chain oil in gas tank', 'Chainsaw accident'], critical: false },
      { task: 'Maintaining yardsite', hazards: ['Slipping, falling, tripping', 'Exposure to Cold', 'Insect bites / stings', 'Excessive noise levels', 'Harassment', 'Chainsaw accident', 'Physical straining'], critical: true },
      { task: 'Maintaining Camp', hazards: ['Electrical shock', 'Harassment', 'Water leaks', 'Working in confined spaces', 'Frozen water lines', 'Fumes from furnace / water heaters', 'Exposure to Heat / burns'], critical: true },
      { task: 'Equipment maintenance', hazards: ['Slipping, falling, tripping', 'Fuel spill', 'Exposure to Cold'], critical: true },
      { task: 'Driving on haul/bush roads', hazards: ['Vehicle accident', 'Drive over debris on road', 'Back into dirt bank', 'Hit ditch / snow bank', 'Fuel spill'], critical: true },
      { task: 'Radio communication', hazards: ['Wrong directions, getting lost', 'Conflict with traffic', 'Failure to establish communication'], critical: false },
    ],
  },
  cook: {
    label: 'Cook',
    tasks: [
      { task: 'Camp Cook/Janitor in general', hazards: ['Fatigue', 'Shift Work Strain', 'Harassment from workers'], critical: false },
      { task: 'Cooking Food', hazards: ['Cutting, scratching hands', 'Exposure to Heat / burns / scalding', 'Electrical shock', 'Spoiled Food'], critical: true },
      { task: 'Cleaning Kitchen', hazards: ['Cuts, scratches', 'Electrical shock', 'Trips, falls'], critical: false },
      { task: 'Cleaning camp, sleeper units', hazards: ['Trips, slips, Falls', 'Back strain', 'Electrical shock'], critical: true },
      { task: 'Grocery run to town', hazards: ['Vehicle accident', 'Hit ditch / snow bank', 'Road Rage / harassment', 'Speeding', 'Back strain carrying heavy boxes'], critical: true },
    ],
  },
  crawlerOperator: {
    label: 'Crawler Operator',
    tasks: [
      { task: 'Mount / Dismount Machine', hazards: ['Slipping, falling, tripping'], critical: true },
      { task: 'Shift inspections', hazards: ['Slipping, falling, tripping', 'Exposure to Cold'], critical: true },
      { task: 'Greasing, Track Cleaning', hazards: ['Slipping, falling, tripping', 'Exposure to Heat', 'Exposure to Cold', 'Pinching, Squashing', 'Physical straining', 'Dust, inhalation, getting in eyes'], critical: true },
      { task: 'Operating in general', hazards: ['Fatigue', 'Ergonomics (RSI)', 'Shift Work, Night Shift', 'Production related Stress', 'Excessive noise levels', 'Machine catching fire'], critical: false },
      { task: 'Walk crawler over distance', hazards: ['Sink machine in swamp', 'Auto / truck accident', 'Trees breaking windows, limbs entering cab', 'Flying debris', 'Tip / Rollover Machine'], critical: true },
      { task: 'Plowing Existing Cutlines', hazards: ['Sink crawler in swamp', 'Trespass onto machine-free zone', 'Trees breaking windows, limbs entering cab', 'Flying debris'], critical: true },
      { task: 'Build roads / water crossings', hazards: ['Trespass onto machine-free zone', 'Build unapproved roads / crossings', 'Tip / Rollover Machine', 'Sink crawler in swamp', 'Trees breaking windows, limbs entering cab', 'Flying debris'], critical: true },
      { task: 'Piling brush', hazards: ['Tip / Rollover Machine', 'Trees breaking windows, limbs entering cab', 'Flying debris'], critical: true },
      { task: 'Reclaiming', hazards: ['Trees/snags entering cab and engine area', 'Tip / Rollover Machine', 'Flying debris'], critical: false },
      { task: 'Build and remove water crossings', hazards: ['Trespass onto machine-free zone', 'Cause ground disturbance in unapproved areas', 'Tip / Rollover Machine', 'Sink crawler in swamp', 'Trees breaking windows, limbs entering cab', 'Flying debris'], critical: true },
      { task: 'Winching', hazards: ['Break winch line', 'Cut / Puncture hands on cable', 'Flying debris entering workstation', 'Debris hitting bystanders'], critical: false },
      { task: 'Fueling machine', hazards: ['Slipping, falling, tripping', 'Exposure to Cold', 'Fuel spill', 'Skin contact with diesel fuel'], critical: true },
      { task: 'Radio communications', hazards: ['Wrong directions, getting lost', 'Mis-understanding, entering no-go zones', 'Failure to communicate with workers'], critical: false },
    ],
  },
  processorOperator: {
    label: 'Processor Operator',
    tasks: [
      { task: 'Mount / dismount machine', hazards: ['Slipping, falling, tripping'], critical: true },
      { task: 'Shift inspections', hazards: ['Slipping, falling, tripping', 'Exposure to Cold'], critical: true },
      { task: 'Greasing, Track Cleaning', hazards: ['Slipping, falling, tripping', 'Exposure to Heat', 'Exposure to Cold', 'Pinching, Squashing', 'Physical straining', 'Dust, inhalation, getting in eyes'], critical: true },
      { task: 'Operating (in general)', hazards: ['Fatigue', 'Ergonomics (RSI)', 'Shift Work, Night Shift', 'Production related Stress', 'Excessive noise levels', 'Machine catching fire'], critical: true },
      { task: 'Walk processor over distance', hazards: ['Sink machine in swamp', 'Auto / truck accident', 'Tip Machine', 'Snag trees or branches with boom'], critical: true },
      { task: 'Processing trees', hazards: ['Conflict with passing vehicles', 'Flying debris breaking windows', 'Branches / limbs hitting cab', 'Rolling logs off deck', 'Break chain or bend saw bars', 'Eye strain'], critical: true },
      { task: 'Quality Checks', hazards: ['Slipping, falling, tripping', 'Exposure to Cold'], critical: true },
      { task: 'Maintenance', hazards: ['Slipping, falling, tripping', 'Exposure to Heat', 'Exposure to Cold', 'Pinching, Squashing', 'Cutting Hands'], critical: true },
      { task: 'Fueling machine', hazards: ['Slipping, falling, tripping', 'Exposure to Cold', 'Fuel spill', 'Skin contact with diesel fuel'], critical: true },
      { task: 'Radio communications', hazards: ['Wrong directions, getting lost', 'Mis-understanding, entering no-go zones', 'Failure to communicate with workers'], critical: false },
    ],
  },
  excavatorOperator: {
    label: 'Excavator Operator',
    tasks: [
      { task: 'Mount / dismount machine', hazards: ['Slipping, falling, tripping'], critical: true },
      { task: 'Shift inspections', hazards: ['Slipping, falling, tripping', 'Exposure to Cold'], critical: false },
      { task: 'Greasing, Track Cleaning', hazards: ['Slipping, falling, tripping', 'Exposure to Heat', 'Exposure to Cold', 'Pinching, Squashing', 'Physical straining', 'Dust, inhalation, getting in eyes'], critical: true },
      { task: 'Operating (in general)', hazards: ['Fatigue', 'Ergonomics (RSI)', 'Shift Work, Night Shift', 'Production related Stress', 'Excessive noise levels', 'Machine catching fire'], critical: true },
      { task: 'Walk excavator over distance', hazards: ['Back over people or equipment', 'Snag trees, facilities, buildings with boom', 'Trees jabbing into side panels or cab', 'Flying debris, trees falling on machine', 'Auto / truck accident', 'Tip Machine', 'Sink Machine'], critical: true },
      { task: 'Excavating', hazards: ['Overhead power lines', 'Buried facilities', 'Cave ins', 'Hit people or equipment with boom or attachment', 'Excavate in the wrong place, trespass', 'Tip Machine', 'Sink Machine', 'Cause ground disturbance in unapproved areas'], critical: true },
      { task: 'Reclaiming', hazards: ['Trees jabbing into side panels or cab', 'Flying debris, trees falling on machine', 'Tip Machine', 'Sink Machine', 'Cause ground disturbance in unapproved areas'], critical: true },
      { task: 'Piling Tops / Brush', hazards: ['Trees jabbing into side panels or cab', 'Flying debris, trees falling on machine', 'Tip Machine', 'Sink Machine'], critical: true },
      { task: 'Camp Setup Support', hazards: ['Back over people or equipment', 'Snag trees, facilities, buildings with boom', 'Overhead power lines'], critical: false },
      { task: 'Fueling machine', hazards: ['Slipping, falling, tripping', 'Exposure to Cold', 'Fuel spill', 'Skin contact with diesel fuel'], critical: true },
      { task: 'Radio communications', hazards: ['Wrong directions, getting lost', 'Mis-understanding, entering no-go zones', 'Failure to communicate with workers'], critical: true },
    ],
  },
  graderOperator: {
    label: 'Grader Operator',
    tasks: [
      { task: 'Mount / Dismount Machine', hazards: ['Slipping, falling'], critical: true },
      { task: 'Shift inspections', hazards: ['Slipping, falling, tripping', 'Exposure to Cold'], critical: true },
      { task: 'Greasing', hazards: ['Slipping, falling, tripping', 'Exposure to Heat', 'Exposure to Cold', 'Pinching, Squashing'], critical: true },
      { task: 'Maintenance on blade', hazards: ['Exposure to Cold', 'Pinching, Squashing', 'Physical straining', 'Dust getting in eyes', 'Injury to hands working on blades or picks', 'Debris getting in eyes when hammering'], critical: true },
      { task: 'Operating in general', hazards: ['Fatigue', 'Ergonomics (RSI)', 'Shift Work, Night Shift', 'Production related Stress', 'Excessive noise levels'], critical: false },
      { task: 'Grading Roads', hazards: ['Get stuck', 'Trees/branches breaking windows', 'Auto / truck accident', 'Harassment from traffic'], critical: true },
      { task: 'Pull Trucks', hazards: ['Back over people or equipment', 'Collision with trucks or vehicles', 'Strap breaking, harming persons or damaging equipment', 'Flying strap debris, entering workstation', 'Pinching or cutting hands'], critical: false },
      { task: 'Fueling machine', hazards: ['Slipping, falling, tripping', 'Exposure to Cold', 'Fuel spill', 'Skin contact with diesel fuel'], critical: false },
      { task: 'Radio communications', hazards: ['Wrong directions, getting lost', 'Mis-understanding, conflict with traffic', 'Failure to communicate with operator', 'Volume too low, unable to hear traffic'], critical: true },
    ],
  },
  logLoaderOperator: {
    label: 'Log Loader Operator',
    tasks: [
      { task: 'Mount / dismount machine', hazards: ['Slipping, falling, tripping'], critical: true },
      { task: 'Shift inspections', hazards: ['Slipping, falling, tripping', 'Exposure to Cold', 'Getting squashed under grapple'], critical: true },
      { task: 'Greasing, Track Cleaning', hazards: ['Slipping, falling, tripping', 'Exposure to Heat', 'Exposure to Cold', 'Pinching, Squashing', 'Physical straining', 'Dust, inhalation, getting in eyes'], critical: true },
      { task: 'Operating (in general)', hazards: ['Fatigue', 'Ergonomics (RSI)', 'Shift Work, Night Shift', 'Production related Stress', 'Excessive noise levels', 'Machine catching fire'], critical: true },
      { task: 'Walk excavator over distance', hazards: ['Flying debris, trees falling on machine', 'Auto / truck accident', 'Tip Machine', 'Sink Machine', 'Trees jabbing into side panels or cab'], critical: true },
      { task: 'Loading & Unloading logs', hazards: ['Sink machine in swamp', 'Auto / truck accident', 'Tip Machine', 'Hitting log trucks with logs or grapple', 'Logs falling off load', 'Logs rolling off deck', 'Breaking bunks/stakes', 'Harassment from truckers', 'Trespassing across block boundaries', 'Ground disturbance', 'Eye strain'], critical: true },
      { task: 'Unloading and Hook on Trailer', hazards: ['Break bunk off of truck', 'Trailer falling to the ground', 'Trailer falling onto persons', 'Break lights with trailer pole', 'Rip air lines / Electrical cord', 'Loader slipping sideways on slopes'], critical: true },
      { task: 'Decking for Skidders', hazards: ['Sink machine in swamp', 'Auto / truck accident', 'Tip Machine', 'Snag trees or branches with boom', 'Trespassing across block boundaries', 'Ground disturbance', 'Hitting equipment with logs or grapple'], critical: true },
      { task: 'Piling Tops / Brush', hazards: ['Trees jabbing into side panels or cab', 'Flying debris, trees falling on machine', 'Tip Machine', 'Sink Machine'], critical: true },
      { task: 'Pushing Trucks', hazards: ['Bend or break stakes on log trailer', 'Loader slipping sideways on slopes', 'Damage lights or tires on trailer', 'Shift load, push logs forward'], critical: false },
      { task: 'Fueling machine', hazards: ['Slipping, falling, tripping', 'Exposure to Cold', 'Fuel spill', 'Skin contact with diesel fuel'], critical: true },
      { task: 'Radio communications', hazards: ['Wrong directions, getting lost', 'Mis-understanding, entering no-go zones', 'Failure to communicate with workers'], critical: false },
    ],
  },
  logTruckDriver: {
    label: 'Log Truck Driver',
    tasks: [
      { task: 'Mount / dismount truck', hazards: ['Slipping, falling, tripping'], critical: true },
      { task: 'Shift inspections', hazards: ['Slipping, falling, tripping', 'Crushing under rolling truck', 'Dust, inhalation, getting in eyes', 'Pinching fingers, hands', 'Exposure to Cold', 'Exposure to Heat'], critical: true },
      { task: 'Maintenance', hazards: ['Slipping, falling, tripping', 'Crushing under rolling truck', 'Dust, inhalation, getting in eyes', 'Pinching fingers, hands', 'Exposure to Cold', 'Exposure to Heat'], critical: true },
      { task: 'Operating log truck (Driving)', hazards: ['Automobile, truck accident', 'Roll over', 'Drive off road', 'Hitting wildlife', 'Speeding', 'Losing a wheel', 'Road rage / harassment / violence', 'Fatigue, falling asleep', 'Shift Work, Night Shift', 'Excessive noise levels', 'Truck catching fire'], critical: true },
      { task: 'Hooking/unhooking trailer', hazards: ['Pinching fingers, hands', 'Fifth wheel not latching properly', 'Backing over people', 'Trailer falling to the ground', 'Rip electrical or air lines', 'Physical straining'], critical: true },
      { task: 'Loading', hazards: ['Logs falling off load', 'Break electrical or air lines', 'Dust, debris in eyes'], critical: false },
      { task: 'Wrapping load', hazards: ['Getting hit with tightened boomers', 'Wrapper touching power line', 'Physical straining', 'Logs falling off load', 'Exposure to cold'], critical: true },
      { task: 'Wrapper checks', hazards: ['Getting hit with tightened boomers', 'Wrapper touching power line', 'Physical straining', 'Being hit by vehicle', 'Logs falling off load', 'Exposure to cold'], critical: true },
      { task: 'Unloading', hazards: ['Getting hit with tightened boomers', 'Falling debris when loosening wrappers', 'Break electrical or air lines', 'Logs falling off load', 'Physical straining', 'Exposure to cold', 'Harassment', 'Getting hit by loader or logs', 'Pinching fingers, hands', 'Trailer falling to the ground'], critical: true },
      { task: 'Fueling truck', hazards: ['Slipping, falling, tripping', 'Fuel spill', 'Exposure to Cold', 'Skin contact with diesel fuel'], critical: true },
      { task: 'Radio communication', hazards: ['Chattering, visiting', 'Volume too low', 'Radio on wrong channel', 'Calling wrong numbers'], critical: false },
      { task: 'Documentation', hazards: ['Pre-Trip Inspection / Daily Logs filled out improperly', 'Missing legal documents', 'TM9 not filled out correctly'], critical: false },
    ],
  },
  lowBedding: {
    label: 'Low Bedding',
    tasks: [
      { task: 'Drive truck on bush road', hazards: ['Truck accident', 'Drive off road into bush'], critical: true },
      { task: 'On lane bridges', hazards: ['Accident with other traffic', 'Drive off road into ditch'], critical: true },
      { task: 'Drive on highway', hazards: ['Truck accident', 'Drive off road into ditch', 'Hitting wildlife', 'Speeding', 'Losing set of wheels', 'Tip / Rollover truck'], critical: true },
      { task: 'Driving in general', hazards: ['Excessive noise', 'Truck catching fire'], critical: true },
      { task: 'Psychological strain in driving', hazards: ['Fatigue', 'Fall asleep while driving', 'Shift work, Night shift', 'Road rage / harassment'], critical: true },
      { task: 'Loading / Unloading equipment', hazards: ['Slide equipment off of lowbed', 'Break electrical or air lines', 'Not securing load properly', 'Dust and debris getting in eyes', 'Physical straining', 'Exposure to cold', 'Freezing / frost bite'], critical: true },
      { task: 'Securing load', hazards: ['Getting hit with boomers'], critical: true },
      { task: 'Tighten wrappers with boomers', hazards: ['Getting hit with boomers'], critical: true },
      { task: 'Documentation (pre-trip / daily log, bill of lading)', hazards: ['Incorrect details', 'Missing details', 'Missing legal documents', 'Wrong info on bill of lading'], critical: true },
    ],
    note: 'This section\'s scanned copy only included the Critical Task Analysis (safe work procedure) sheets, not a summary worksheet with criticality scoring — hazards above are pulled from those sheets directly, so no consequence/frequency/probability ratings are available for this job.',
  },
  mechanic: {
    label: 'Mechanic',
    tasks: [
      { task: 'Mechanic in general', hazards: ['Fatigue', 'Shift Work, Night Shift', 'Production related Stress', 'Excessive noise levels', 'Exposure to Cold', 'Pinching, Squashing', 'Pinching or cutting hands', 'Harassment from workers', 'Physical straining', 'Problem with wildlife', 'Insect bites / stings', 'Exposure to hazardous chemicals', 'Falling from heights'], critical: true },
      { task: 'Mount / dismount machine', hazards: ['Slipping, falling, tripping'], critical: true },
      { task: 'Inspections', hazards: ['Slipping, falling, tripping', 'Pinching, Squashing', 'Get hit or run over by machine', 'Exposure to Cold', 'Miss defective tools', 'Exposure to Heat / burns'], critical: true },
      { task: 'Using Hand tools', hazards: ['Scraping knuckles', 'Break tools'], critical: false },
      { task: 'Hammering metal', hazards: ['Excessive noise levels', 'Physical straining', 'Flying objects / debris', 'Sprained wrist/fingers', 'Scraping knuckles'], critical: true },
      { task: 'Using Electric tools', hazards: ['Sprained wrist or fingers', 'Flying sparks', 'Electrical shock', 'Exposure to Heat / burns', 'Get clothing caught in moving tools', 'Excessive noise levels', 'Flying, spinning metal objects', 'Jamming debris between guards and blades'], critical: true },
      { task: 'Cutting', hazards: ['Exposure to Heat / burns', 'Flying sparks', 'Flashes', 'Falling hot pieces of metal', 'Machine catching fire', 'Exposure to fumes'], critical: true },
      { task: 'Welding', hazards: ['Machine catching fire', 'Exposure to Heat / burns', 'Flashes', 'Electrical shock', 'Excessive noise levels', 'Flying Flux', 'Exposure to Heat', 'Exposure to fumes', 'Flying sparks'], critical: true },
      { task: 'Remove hydraulic hoses', hazards: ['Burns from hot oil', 'Hydraulic injection', 'Hydraulic explosion'], critical: false },
      { task: 'Driving off-road/block', hazards: ['Vehicle accident', 'Drive over debris on road', 'Back into dirt bank', 'Hit ditch / snow bank'], critical: true },
      { task: 'Radio communication', hazards: ['Wrong directions, getting lost', 'Vehicle Accident', 'Failure to establish communication'], critical: false },
    ],
  },
  managerSupervisor: {
    label: 'Manager / Supervisor',
    tasks: [
      { task: 'Managing (work in general)', hazards: ['Fatigue', 'Shift Work, Night Shift', 'Slipping, falling, tripping'], critical: true },
      { task: 'Planning', hazards: ['Psychological Stress', 'Production related Stress'], critical: false },
      { task: 'Communicate with employees', hazards: ['Lack of communication', 'Harassment from workers'], critical: false },
      { task: 'Train employees', hazards: ['Harassment from workers', 'Communication issues', 'Improper training'], critical: false },
      { task: 'Drive pickup on haul/bush road', hazards: ['Vehicle accident', 'Drive over debris on road', 'Back into dirt bank', 'Hit ditch / snow bank', 'Pass working equipment'], critical: true },
      { task: 'Tour worksites', hazards: ['Vehicle accident', 'Drive over debris on road', 'Back into dirt bank', 'Hit ditch / snow bank', 'Pass working equipment'], critical: true },
      { task: 'Inspections', hazards: ['Slipping, falling, tripping', 'Get hit or run over by machine', 'Exposure to Cold'], critical: true },
      { task: 'Radio communication', hazards: ['Wrong directions, getting lost', 'Vehicle Accident', 'Failure to establish communication'], critical: false },
      { task: 'Supervising in general', hazards: ['Managing long days: Fatigue, Shift work or night shift', 'Running around: Slips, trips and falls'], critical: true },
    ],
  },
  safetyAdmin: {
    label: 'Safety / Office Admin',
    tasks: [
      { task: 'Working in the office', hazards: ['Paper cuts', 'Planning, studying stress', 'Fatigue', 'Straining neck and eyes (RSI)', 'Harassment from workers', 'Psychological Stress', 'Production related Stress'], critical: false },
      { task: 'Enforce health and safety program', hazards: ['Communication issues', 'Harassment from workers'], critical: false },
      { task: 'Communicate with employees', hazards: ['Lack of communication', 'Harassment from workers'], critical: false },
      { task: 'Train employees, orientations', hazards: ['Harassment from workers', 'Communication issues', 'Improper training'], critical: false },
      { task: 'Drive pickup on haul/bush road', hazards: ['Vehicle accident', 'Drive over debris on road', 'Back into dirt bank', 'Hit ditch / snow bank'], critical: true },
      { task: 'Inspections', hazards: ['Slipping, falling, tripping', 'Get hit or run over by machine', 'Exposure to Cold'], critical: true },
      { task: 'Radio communication', hazards: ['Wrong directions, getting lost', 'Vehicle Accident', 'Failure to establish communication'], critical: false },
    ],
  },
  skidderOperator: {
    label: 'Skidder Operator',
    tasks: [
      { task: 'Mount / dismount machine', hazards: ['Slipping, falling, tripping'], critical: true },
      { task: 'Shift inspections', hazards: ['Slipping, falling, tripping', 'Exposure to Cold'], critical: true },
      { task: 'Greasing', hazards: ['Slipping, falling, tripping', 'Exposure to Heat', 'Exposure to Cold', 'Pinching, Squashing'], critical: true },
      { task: 'Operating (in general)', hazards: ['Ergonomics (RSI)', 'Shift Work, Night Shift', 'Production related Stress', 'Excessive noise levels', 'Machine catching fire'], critical: false },
      { task: 'Walk skidder over distance', hazards: ['Back over people or equipment', 'Drive over parked vehicle', 'Auto / truck accident', 'Tip / rollover Machine', 'Ground disturbance / sink machine', 'Trees or snags entering cab or engine'], critical: true },
      { task: 'Skid trees', hazards: ['Tip / rollover Machine', 'Trees fall on skidder', 'Flying debris', 'Break windows', 'Ground disturbance / get stuck', 'Rough terrain making operator sick', 'Trespass over boundary onto machine-free zone'], critical: true },
      { task: 'Deck trees', hazards: ['Tip / rollover Machine', 'Flying debris', 'Break windows', 'Ground disturbance / get stuck', 'Trees or snags entering cab or engine', 'Conflict with vehicles on road'], critical: true },
      { task: 'Pull Trucks', hazards: ['Back over people or equipment', 'Collision with trucks or vehicles', 'Strap breaking, harming persons or damaging equipment', 'Flying strap debris, entering workstation', 'Pinching or cutting hands'], critical: false },
      { task: 'Fueling machine', hazards: ['Slipping, falling, tripping', 'Exposure to Cold', 'Fuel spill', 'Skin contact with diesel fuel'], critical: true },
      { task: 'Radio communications', hazards: ['Wrong directions, getting lost', 'Mis-understanding, entering no-go zones', 'Failure to communicate with workers'], critical: false },
    ],
  },
};

// Auto-builds a watch-only job-hazard video course (see TRAINING_COURSES
// below) from JOB_HAZARDS data, for every role except buncherOperator
// (hand-written there as the approved style sample). Narration text is
// template-generated from each task's hazard list rather than bespoke
// prose per task — 126 tasks across 13 roles would be a lot to
// hand-author individually — with a rotating pool of intro/outro
// phrasing (picked by task position, critical tasks get their own pool)
// so consecutive tasks in the same course don't all read identically.
// Regenerates automatically if JOB_HAZARDS content ever changes.
// JOB_HAZARDS' hazard phrases have inconsistent capitalization in the
// source manual (e.g. "Exposure to Cold", "Trips, slips, Falls") — fine
// as short labels in the Job Hazards list, but reads oddly mid-sentence
// in narration. Lowercases the first letter of every word so they read
// as normal prose, except words that are ALL CAPS (acronyms like RSI)
// which are left alone.
function jhSentenceCase(s) {
  return s.replace(/\S+/g, (word) => {
    const letters = word.replace(/[^A-Za-z]/g, '');
    if (letters.length >= 2 && letters === letters.toUpperCase()) return word;
    return word.charAt(0).toLowerCase() + word.slice(1);
  });
}
function jhHazardListText(hazards) {
  const list = hazards.map(jhSentenceCase);
  if (list.length === 1) return list[0];
  return list.slice(0, -1).join(', ') + ', and ' + list[list.length - 1];
}
// One slide (or two, if the list is long) covering EVERY hazard that
// comes up anywhere in this job, all in one place at the start of the
// course, instead of repeating hazards task by task — then a single
// short slide per task afterward, naming just its top hazard(s) rather
// than a full list, so the course reads as an overview plus quick
// task-by-task notes instead of restating the same hazards over and
// over. Cuts total slide count substantially versus the old one-full-
// hazard-list-per-task format.
// JOB_HAZARDS occasionally phrases the same hazard slightly differently
// between tasks (e.g. "Slipping, falling" vs "Slipping, falling,
// tripping") — exact-string dedup alone leaves both in the overview
// list, reading as if it said the same thing twice in a row. This drops
// any hazard whose normalized text is fully contained in a longer one
// also present, keeping the more complete phrasing.
function jhDedupeHazards(hazards) {
  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const list = [...new Set(hazards)];
  return list.filter((h) => {
    const n = norm(h);
    return !list.some((other) => other !== h && norm(other).length > n.length && norm(other).includes(n));
  });
}
// Every JOB_HAZARDS role besides buncherOperator — each maps to its own
// icon key in JOB_ROLE_GLYPHS (same key as the JOB_HAZARDS/role name
// here, kept 1:1 on purpose so there's nothing extra to keep in sync).
// Also used below just to enumerate every role for the orientation
// videos, now that the standalone Job Hazards videos this list used to
// build have been retired in favor of folding hazards into orientation.
const JOB_HAZARD_AUTO_ROLE_KEYS = [
  'campAttendantChainsawOperator', 'cook', 'crawlerOperator', 'processorOperator',
  'excavatorOperator', 'graderOperator', 'logLoaderOperator', 'logTruckDriver',
  'lowBedding', 'mechanic', 'managerSupervisor', 'safetyAdmin', 'skidderOperator',
];

// Every JOB_HAZARDS role, buncherOperator included this time.
const ALL_JOB_HAZARD_ROLE_KEYS = ['buncherOperator', ...JOB_HAZARD_AUTO_ROLE_KEYS];

// The company Employee Safety Orientation, using the exact wording from
// the written manual (the user's own edited document) — identical for
// every role except one module (see buildOrientationModules below),
// which slots in that role's own hazard summary right above Worker
// Rights, the same spot it sits in the written manual.
const ORIENTATION_MODULES_BASE = [
  {
    title: 'Harder Contracting Ltd. Employee Safety Orientation',
    content: [
      "Harder Contracting Ltd. is committed to the safety of its staff, equipment, the environment, and the public. Management is committed to the physical, psychological and social wellbeing of employees. Our goal is to maintain a successful business safely, and to continually improve the Health and Safety performance of this company. We support our safety program and believe that teamwork is essential to an injury and accident free workplace.",
      "Management is responsible and accountable for the development and maintenance of the company's Health and Safety program in every area of company operations. Workers and other worksite parties (subcontractors) are responsible and accountable to adhere to all company, municipal, provincial and federal rules and regulations.",
      'Our Health and Safety Program has been developed to support the commitment to safety and meet or exceed legislative requirements and accepted industry standards.',
    ],
  },
  {
    title: 'Job-Specific Training and Hazard Assessments',
    content: [
      'A site-specific or field-level hazard assessment will be completed when worksite conditions change, non-routine work is added, or work is performed at a temporary or mobile worksite. Employees have the right to refuse dangerous work. Work will proceed only after corrective action has eliminated or controlled identified hazards.',
    ],
  },
  // <<HAZARDS>> — buildOrientationModules inserts this role's hazard
  // summary here, right above Worker Rights.
  {
    title: 'Worker Rights',
    content: [
      "Right to Refuse Dangerous Work: You have the right to refuse work if you have reasonable grounds to believe the work presents an undue hazard, a serious and imminent threat to your health and safety, or someone else's. If you believe something is unsafe, stop and report the concern and the reason for the refusal to your supervisor. We will investigate the hazard and take steps to correct it. You will not be disciplined for exercising this right in accordance with the OHS Act.",
      "Right to Know About Workplace Hazards: You have the right to know about the hazards associated with your work. Your employer must provide you with the information, instruction, training and supervision you need to work safely. This includes being informed about workplace hazards, safe work procedures, emergency procedures, and the proper use of Personal Protective Equipment. If you're unsure about the hazard or how to do a job safely, ask your supervisor before proceeding.",
      "Right to Participate in Health and Safety Activities: This means you can raise safety concerns, report hazards, provide input on safe work procedures, and participate in your workplace's health and safety program. You are encouraged to speak up when you see something that could cause harm.",
      'OH&S Act, Regulations and Code: Harder Contracting Ltd. follows Alberta\'s Occupational Health and Safety Act, Regulation, and Code. These provincial laws establish the minimum health and safety requirements for our workplace. You have rights and responsibilities under this legislation, and you are expected to follow the applicable safety requirements, procedures and training provided by the company. A current copy of the OHS Act, Regulation and Code is available for you to reference if you have any questions.',
    ],
  },
  {
    title: 'Safety Responsibilities — Worker',
    content: [
      'Take responsibility for their safety and the safety of others by ensuring that they do not violate the rules. Use safe work procedures. Report unsafe conditions. Make safety suggestions. Report unsafe acts. Use safe work procedures. Make safety suggestions. Set a good example.',
    ],
  },
  {
    title: 'Safety Responsibilities — Supervisors and Safety Coordinator',
    content: [
      'Promote safety awareness. Establish safe work procedures. Instruct workers. Correct unsafe practices. Detect troubled employees. Correct unsafe conditions. Enforce safety rules. Inspect for hazards. Investigate all incidents. Ensure proper maintenance. Comply with regulations. Set a good example.',
    ],
  },
  {
    title: 'Safety Responsibilities — Manager',
    content: [
      'Establish a safety policy. Provide a safe work place. Maintain a safety program. Ensure proper training for workers. Ensure Personal Protective Equipment is available. Ensure regular inspections are done. Correct unsafe conditions. Provide first aid. Investigate all accidents. Report injuries to WCB. Ensure compliance with regulations. Set a good example.',
    ],
  },
  {
    title: 'Safe Work Practices and Procedures — Equipment',
    content: [
      'Complete the daily pre-start inspection before operating equipment. Walk around the equipment and check for damaged hoses or fittings, leaks, cracked welds, and loose bolts. Refuel equipment at the end of each shift and at least 100 m from any watercourse.',
      'Use the provided handles when entering, exiting, or moving around equipment. Maintain three-point contact when mounting and dismounting. Stay within block boundaries. When parking equipment, lower all hydraulic attachments. Seat belts must be worn. Watch for overhead hazards. Operators must complete radio checks when entering or exiting equipment.',
    ],
  },
  {
    title: 'Safe Work Practices and Procedures — Driving',
    content: [
      "Know where the vehicle's insurance and registration documents are kept and ensure they are current. Seat belts must be worn whenever the vehicle is in motion. Follow posted speed limits.",
      "Use radio communication on bush roads. Always call before passing equipment operating near the road. Drivers must monitor the vehicle's operating condition, fluid levels, handling, and other safety-related conditions, and report problems to management. Use the vehicle respectfully as you would your own.",
    ],
  },
  {
    title: 'Emergency Procedures — First Aid, Fire Extinguishers, and Spill Kits',
    content: [
      'Each vehicle is equipped with a CSA Type 3 intermediate first aid kit, a spill kit containing at least 10 white and five grey absorbent pads, and an ABC-class fire extinguisher 5lb or greater.',
      'At camp, all four exits have a fire extinguisher. A first aid kit, stretcher, blankets, and splint are located in the office. The emergency response procedures and evacuation plan are posted on the board in the dining room.',
    ],
  },
  {
    title: 'Spill Response',
    content: [
      '1. Stop the source if it is safe to do so. 2. Protect yourself and others—keep people away from the spill and eliminate ignition sources, if applicable. 3. Contain the spill using spill kits, absorbents, berms, plugs, or other appropriate materials, especially to prevent it from reaching soil or water.',
      '4. Notify the supervisor or company immediately. 5. Report externally when required, based on the substance, amount, location, and applicable Alberta environmental requirements. 6. Clean up the spill and dispose of contaminated material properly. 7. Document the incident and restock the spill kit.',
    ],
  },
  {
    title: 'Accident and Incident Investigation Policy',
    content: [
      'It is the policy of Harder Contracting Ltd. to report and investigate all accidents, incidents, work refusals, near misses and occupational health occurrences regardless of the severity of injury or the amount of property damage. The extent of the investigation will depend on the outcome or potential outcome of the incident. Management and supervisors are responsible for investigation results and will be held accountable for timely investigations, relevant root causes and ensuring that corrective actions resulting from the investigation are implemented.',
      'Immediately following the accident/incident an injured person is to be protected from further injury and receive medical attention. Once the injured person has been removed from the area, steps are to be taken to prevent further damage to equipment and materials. In all cases of a serious incident, injury or fatality, the company owner is to be notified immediately. Legislation requires all accidents and incidents that have potential for serious injury to be reported to O.H.&S. within 24 hours of occurrence.',
      'Following an accident/incident the foremen must document: Names, addresses and telephone numbers of the people directly involved. Equipment and material involved. Environmental factors involved. A time log of events and activities. In all cases of a serious accident, injury or fatality, the first on the scene must secure the site so as not to disturb the scene of the accident that is reportable to O.H.&S. under the Designation of Serious Injury and Accident Regulations.',
    ],
  },
  {
    title: 'Emergency Contact List',
    content: [
      "The full emergency contact list — Emergency and Fire (911), the company owners, the Safety Coordinator, ambulance and hospital numbers, RCMP, OH&S, and more — is posted at camp, and is also kept up to date right in this app, under Safety.",
    ],
  },
  {
    title: 'Discipline Policy',
    content: [
      'To ensure that all employees and subcontractors are held accountable for their own actions in relation to unsafe work practices, on the job safety, and company rules and regulations, the following disciplinary action steps may be taken by the company.',
      'Verbal Warning — First Infraction: A verbal warning is the first step in disciplinary action and should be utilized when supervisors notice that safe work procedures or company policies are not being followed. The verbal warning will be documented and sent to the appropriate management official.',
      'Written Warning: After issuing a verbal warning (or if an initial, serious infraction occurs), supervisors should issue a written warning indicating whether or not the employee should participate in formal or informal training. Written notice will be documented as a "Written Warning" and sent to the appropriate management official.',
      'Suspension: Serious infractions and (continued) lack of personal accountability will result in a suspension from work. Management will determine whether or not the employee will undergo a suspension, the suspension will be extended for a longer period of time, or the employee will be demoted or terminated from their current position. A copy of all written warnings and/or suspensions will be sent to the individual\'s personnel file.',
    ],
  },
  {
    title: 'Workplace Violence and Harassment',
    content: [
      'Our company shall provide a safe environment for all personnel including visitors and is committed to having zero violence/harassment on the work site. Acts and/or threats of violence/harassment by employees on our work sites will not be tolerated. These acts and/or threats will be grounds for appropriate remedial action, including but not limited to, discipline up to and including termination of employment and criminal prosecution. Similarly, acts and/or threats of violence/harassment by visitors against employees will not be tolerated and will be grounds for appropriate remedial action, including but not limited to criminal prosecution.',
      'Employees will receive training and instruction on workplace violence and harassment policies and procedures during orientation. The policy and procedures will be reviewed annually with all employees.',
      'Violence/harassment is any action imposed on another that harms, injures or intimidates. Violence is typically physical in nature. Violence/harassment includes, but is not limited to threats, assaults and abuse. Violence can also include bullying and intimidation, harassment, physical and sexual assault and stalking.',
      "Employees are responsible to report all threats or acts of violence/harassment, both direct and indirect, as soon as possible. If your immediate supervisor cannot be reached, contact any other company supervisory personnel. Be specific when reporting the facts of the incident.",
    ],
  },
  {
    title: 'Drug and Alcohol Policy',
    content: [
      'Harder Contracting Ltd. is committed to providing a safe and productive workplace for employees, contractors, and visitors. The inappropriate use of drugs and alcohol can have adverse effects on job performance, the health of employees and the safety of the individual and his/her co-workers.',
      'Harder Contracting Ltd. considers all employee positions and worksites to be safety-sensitive. All employees are therefore subject to this policy. An employee, contractor, or visitor may not use, possess, or offer for sale alcohol or illicit drugs while at a company workplace or while engaged in company business. Drug testing will be done after any incident or when there is a suspicion of drug or alcohol use.',
      "If an employee is suspected of being under the influence of drugs or alcohol, or if an incident has occurred, the supervisor will stop work immediately, bring the employee to the office or site supervisor's trailer for a discussion, and document who was involved, what happened, where and when it happened, and all other relevant details. The employee will then be transported off site by the supervisor or a designated employee.",
      'If the employee has a substance abuse or substance dependency problem, the company is committed to assisting the employee in finding a medically recognized individualized assessment, treatment and rehabilitation.',
    ],
  },
  {
    title: 'Lockout/Tagout Procedure',
    content: [
      'Lower all implements before shutdown. Locate the master switch on equipment and disconnect the key (in vehicles this is the ignition). Place the key below the master switch. Place an "out of service" sign on the seat or at the cab entrance of the equipment. Do not replace the key without proper authorization from a supervisor or until it is time to return to service and re-energize the equipment.',
    ],
  },
  {
    title: 'Safety Meetings and Tailgate Meetings',
    content: [
      'Harder Contracting Ltd. holds a safety meeting once each month. Employees are expected to attend and participate. These meetings are used to discuss workplace hazards, recent incidents or near misses, safe work procedures, equipment concerns, and changes affecting worker safety. Employees are encouraged to ask questions and report safety concerns or suggestions. Attendance and the subjects discussed will be documented.',
      'Tailgate meetings will be held regularly to address safety concerns raised by employees or management.',
    ],
  },
  {
    title: 'Personal Protective Equipment — Hard Hats',
    content: [
      'A hard hat helps protect you from impacts, falling objects, bumps, chemical or harmful-substance splashes, and contact with energized objects or equipment.',
      'Use the right head protection: Wear approved equipment that is suitable for the job hazards and meets applicable Alberta OHS and CSA requirements. Know the two parts — the shell deflects blows, the suspension absorbs and spreads impact energy — both must be compatible and in good condition. Use approved attachments only: face shields, hearing protection, lights, liners and chin straps must be designed for that specific hard hat and installed as directed. A bump cap is not a hard hat — it may only be used when the sole hazard is bumping your head against a stationary object and the employer has approved it.',
      'Inspect before every use: check the shell for cracks, holes, pits, brittleness, dents, fading, chalking or other damage. Check the suspension, straps and adjustment system for wear, stretching, tears or damage. Make sure the shell and suspension fit correctly and all parts are compatible.',
      'Remove from service and replace immediately if the hard hat is cracked, holed, pitted, brittle, deformed or otherwise damaged; if it has taken a hard blow or impact, even when no damage is visible; or if any part is damaged, its safety is in doubt, or the manufacturer\'s replacement date has been reached.',
      'Never drill, cut, remove the brim/peak, or alter the shell or suspension. Never use paint, solvents or unapproved stickers/chemicals that could weaken the shell. Never use a metal or conductive liner where electrical hazards may exist. Never wear or route a chin strap contrary to the manufacturer\'s instructions. Never carry or store objects inside the hard hat while wearing it.',
    ],
  },
  {
    title: 'Hearing Protection',
    content: [
      'Where sound levels exceed the lower exposure limit of 85 dBA for 8 hours, hearing protection must be worn. As a rule of thumb, hearing protection should be worn when a normal conversation cannot be heard at a distance of 1 metre. Hearing protection must be in the form of earmuffs or earplugs, as stated in the Alberta Occupational Health and Safety Code, Part 16, Noise Exposure.',
    ],
  },
  {
    title: 'Foot Protection',
    content: [
      "Where there is a danger of injury to a worker's foot, protective footwear that meets applicable CSA requirements must be worn, as stated in the Alberta Occupational Health and Safety Code, Part 18, section 233. Harder Contracting Ltd. requires all employees to wear approved protective footwear while working. This requirement is mandatory.",
      'Daily inspection: Each worker must inspect their Personal Protective Equipment daily to ensure it is in proper condition and will protect the worker for the purpose for which it was designed.',
    ],
  },
  {
    title: 'Eye Protection',
    content: [
      "Where there is a danger of injury to or irritation of a worker's eyes or face, the worker must wear protective equipment that meets applicable CSA requirements. Harder Contracting Ltd. requires all employees to wear appropriate eye protection when grinding, welding, performing mechanical work, or carrying out any other task that could expose the eyes to flying particles, sparks, debris, chemicals, or other hazards. This requirement is mandatory.",
    ],
  },
];
// Builds one role's orientation video — the same ORIENTATION_MODULES_BASE
// content, with that role's hazard summary spliced in right above
// Worker Rights (index 2), exactly where it sits in the written manual.
// Reuses the same hazard-dedup/list-text helpers the retired per-role
// Job Hazards videos used to.
function buildOrientationModules(jobKey) {
  const tasks = JOB_HAZARDS[jobKey].tasks;
  const seen = new Set();
  const rawHazards = [];
  tasks.forEach((t) => t.hazards.forEach((h) => { if (!seen.has(h)) { seen.add(h); rawHazards.push(h); } }));
  const allHazards = jhDedupeHazards(rawHazards);
  const roleLabel = JOB_HAZARDS[jobKey].label;
  const hazardContent = allHazards.length > 14
    ? [
        `As a ${roleLabel}, keep an eye out for: ${jhHazardListText(allHazards.slice(0, Math.ceil(allHazards.length / 2)))}.`,
        `And also: ${jhHazardListText(allHazards.slice(Math.ceil(allHazards.length / 2)))}. Treat these as a constant background risk through your workday.`,
      ]
    : [`As a ${roleLabel}, keep an eye out for: ${jhHazardListText(allHazards)}. Treat these as a constant background risk through your workday.`];
  const hazardsModule = { title: `Hazards for ${roleLabel}`, content: hazardContent };
  return [
    ORIENTATION_MODULES_BASE[0],
    ORIENTATION_MODULES_BASE[1],
    hazardsModule,
    ...ORIENTATION_MODULES_BASE.slice(2),
  ];
}
const ORIENTATION_AUTO_COURSES = {};
ALL_JOB_HAZARD_ROLE_KEYS.forEach((jobKey) => {
  const courseKey = 'orientation' + jobKey.charAt(0).toUpperCase() + jobKey.slice(1);
  ORIENTATION_AUTO_COURSES[courseKey] = {
    label: `Employee Safety Orientation — ${JOB_HAZARDS[jobKey].label}`,
    subtitle: 'Company safety orientation, narrated video (no quiz)',
    noQuiz: true,
    icon: jobKey,
    modules: buildOrientationModules(jobKey),
    quiz: [],
  };
});

// Where each course's pre-recorded narration lives on the site. Clips are
// mp3s under media/ grouped per course; the id always carries its own
// course prefix (buildCourseSlides makes ids like "orientationBase-4-2",
// "orientationMechanic-2-0", "tdg-3-2", "whmis-quiz-5"), so the folder
// follows from the prefix. Anything not yet grouped lands in media/ itself,
// never back in the repo root.
const mediaUrlFor = (id) =>
  String(id).startsWith('orientation') ? `./media/orientation/${id}.mp3` :
  String(id).startsWith('tdg') ? `./media/tdg/${id}.mp3` :
  String(id).startsWith('whmis') ? `./media/whmis/${id}.mp3` :
  `./media/${id}.mp3`;

// WHMIS and TDG training course content + quizzes, shown on the Safety
// page under Training. Quiz results are saved per worker to Firebase
// (trainingRecords/{mechanic}/{courseKey}) so admins can see who's passed.
const TRAINING_COURSES = {
  whmis: {
    label: 'WHMIS 2015',
    subtitle: 'Workplace Hazardous Materials Information System',
    passScore: 80,
    modules: [
      {
        title: 'What is WHMIS and why it matters',
        content: ['WHMIS (Workplace Hazardous Materials Information System) is Canada\'s national system for giving workers information about hazardous products used, stored, or handled on the job — things like fuel, degreasers, chain oil, paint, welding gases, and cleaning chemicals.', 'WHMIS 2015 aligns Canada with the international GHS (Globally Harmonized System), so labels and Safety Data Sheets look the same no matter where a product was made.', 'WHMIS rests on three pillars: (1) supplier and workplace labels, (2) Safety Data Sheets (SDS), and (3) worker education and training — this course covers all three.'],
      },
      {
        title: 'Your rights and responsibilities',
        content: ['Every worker has the right to know what hazardous products they\'re working with, how to handle them safely, and what to do in an emergency.', 'Suppliers must classify hazardous products and provide a compliant label and SDS to the employer.', 'The employer (Harder Contracting) must maintain an up-to-date SDS binder/library, ensure every hazardous product is properly labelled, and train workers before they use a controlled product.', 'Workers must attend training, follow safe work procedures, use required PPE, and never remove or deface a label.'],
      },
      {
        title: 'Labels: supplier vs. workplace',
        content: ['A supplier label comes from the manufacturer and must include: product identifier, pictogram(s), signal word (Danger or Warning), hazard statement(s), precautionary statement(s), and supplier identifier.', 'A workplace label is created on-site when a product is transferred into another container (e.g. pouring chain oil into a smaller jug). At minimum it needs the product name, safe handling information, and a note to consult the SDS.', 'Never use a product from an unlabelled container. If you can\'t identify what\'s in a container, don\'t use it — report it.'],
      },
      {
        title: 'The WHMIS hazard pictograms',
        content: ['There are 9 WHMIS pictograms, each representing a hazard class: Flame (flammable), Flame Over Circle (oxidizer), Exploding Bomb (explosive/reactive), Gas Cylinder (compressed gas), Corrosion (corrosive to skin/metal), Skull and Crossbones (acutely toxic — can kill in small amounts), Health Hazard (carcinogen, respiratory sensitizer, organ damage), Exclamation Mark (irritant, less severe health effects), and Biohazardous Infectious Materials.', 'Diesel fuel and gasoline carry the Flame pictogram. Many degreasers and battery acid carry Corrosion. Welding/cutting gas cylinders carry Gas Cylinder and often Flame.', 'A product can carry more than one pictogram if it has more than one type of hazard.'],
      },
      {
        title: 'Safety Data Sheets (SDS)',
        content: ['Every hazardous product must have an SDS on file — Harder Contracting keeps these accessible on the Safety page under \'SDS Sheets\', viewable on your phone.', 'An SDS has 16 standard sections, but the ones that matter most day-to-day are: Section 2 (hazards), Section 4 (first aid), Section 5 (fire-fighting), Section 6 (accidental release/spills), Section 7 (handling & storage), and Section 8 (exposure controls/PPE).', 'Check the SDS before using a product for the first time, and know where to find it fast in an emergency.'],
      },
      {
        title: 'Safe handling, PPE, and storage',
        content: ['Always use the PPE specified for a product — gloves, eye protection, respiratory protection — as listed on the label or SDS.', 'Store hazardous products the way the SDS specifies — upright, away from incompatible materials (e.g. keep oxidizers away from fuels), and in a ventilated area where required.', 'Never mix chemicals unless you know it\'s safe to do so — some combinations (like bleach and ammonia) create dangerous gases.'],
      },
      {
        title: 'Spills, exposure, and emergency response',
        content: ['If you\'re exposed (skin contact, eye contact, inhalation), follow the first-aid section of the SDS immediately — usually flush with water for a set number of minutes — and get medical attention if needed.', 'For a spill, refer to Section 6 of the SDS. Contain it if you safely can, stop the source, and report it right away — don\'t try to handle a large or unfamiliar spill alone.', 'Report every exposure or spill incident through the Safety page, even if it seems minor — this is how patterns get caught before someone gets seriously hurt.'],
      },
    ],
    quiz: [], // WHMIS no longer uses a flat quiz array — see WHMIS_QUESTION_POOLS below.
             // Kept as an empty array (not removed) so anything reading
             // course.quiz.length as a defensive fallback doesn't break.
  },
  tdg: {
    label: 'TDG Awareness',
    subtitle: 'Transportation of Dangerous Goods (Canada)',
    passScore: 80,
    modules: [
      {
        title: 'What is TDG and when it applies',
        content: ['The Transportation of Dangerous Goods Act and Regulations (TDGR) govern how dangerous goods are handled, offered for transport, and transported on Canadian roads.', 'At Harder Contracting, this mainly applies to diesel fuel transport (fuel trucks, service trucks carrying fuel/lubricants) and anyone hooking/hauling equipment or materials classified as dangerous goods.', 'This course is a general awareness overview. Depending on your specific role — especially fuel truck operation — you may need to complete a recognized, certified TDG training course to legally handle or transport dangerous goods. Check with your supervisor about what\'s required for your position.'],
      },
      {
        title: 'The 9 classes of dangerous goods',
        content: ['Class 1 — Explosives. Class 2 — Gases (flammable, non-flammable/non-toxic, or toxic — includes propane, welding gases). Class 3 — Flammable liquids (this is where diesel and gasoline fall). Class 4 — Flammable solids, substances liable to spontaneous combustion, or dangerous when wet.', 'Class 5 — Oxidizing substances and organic peroxides. Class 6 — Toxic and infectious substances. Class 7 — Radioactive materials. Class 8 — Corrosives (like battery acid). Class 9 — Miscellaneous dangerous products (includes some environmentally hazardous substances).', 'Diesel fuel is Class 3, Flammable Liquid — the class you\'ll encounter most often in this operation.'],
      },
      {
        title: 'Shipping documents',
        content: ['Any shipment of dangerous goods above the exempt quantity needs a shipping document showing: the shipping name, class, UN number, packing group, and quantity of the dangerous goods being transported.', 'The shipping document must be within reach of the driver — not locked in a separate compartment — and available immediately in an emergency.', 'For a fuel truck, this is typically part of your daily paperwork alongside your pre-trip inspection and log.'],
      },
      {
        title: 'Safety marks: placards and labels',
        content: ['Above certain quantity thresholds, a vehicle carrying dangerous goods must display placards — the diamond-shaped safety marks that identify the class of goods being carried (e.g. the red Flammable Liquid placard for diesel).', 'Placards must be visible on all four sides of the vehicle/trailer and must match what\'s actually being carried — never leave up a placard for a load that\'s no longer on board.', 'Individual containers and packages also carry labels showing the same class information at a smaller scale.'],
      },
      {
        title: 'Handling dangerous goods at Harder Contracting',
        content: ['When fueling machines in the field, follow the same principles as any dangerous goods handling: keep ignition sources away, avoid spills, and know where the nearest spill kit is.', 'If you\'re transporting fuel drums, jugs, or a slip tank on a truck, know the quantity you\'re carrying — small quantities may fall under exemptions, but it\'s the driver/employer\'s responsibility to know which rules apply, not to assume.', 'Never mix or transport dangerous goods that are incompatible with each other in the same load without knowing it\'s permitted.'],
      },
      {
        title: 'Emergency response and reporting',
        content: ['In a dangerous goods incident (spill, fire, leak) involving a placarded load, TDG requires an immediate report to the appropriate authorities if release thresholds are met — this is normally handled by the company/supervisor, but as the driver you must report to your supervisor immediately and know the basics of what\'s on board.', 'Keep the shipping document and any Emergency Response Assistance Plan (ERAP) information accessible — for higher-risk goods, an ERAP may be required, which gives responders a specific plan for that product.', 'Your first priority in any incident is your own safety and the safety of others nearby — get clear, then report.'],
      },
      {
        title: 'Training and certification requirements',
        content: ['TDG requires anyone who handles, offers for transport, or transports dangerous goods to be adequately trained — trained means you understand the hazards and TDG requirements relevant to your specific duties.', 'Depending on your role, formal TDG certification (typically valid for a set period before requiring renewal) may be legally required, not just recommended. This awareness course does not replace that certification where it\'s required.', 'Talk to your supervisor about whether your specific job (e.g. fuel truck driver) requires a certified TDG course, and when your certification is due for renewal.'],
      },
    ],
    quiz: [], // TDG now uses the video course + TDG_QUESTION_POOLS below,
              // same as WHMIS — kept as an empty array (not removed) for
              // the same defensive-fallback reason as WHMIS's above.
  },
  // Flat-quiz courses built around an outside video (see `videoUrl`) —
  // same shape as TDG's old flat quiz, no COURSE_VIDEO_CHECKPOINTS entry
  // (that's what keeps them out of video-checkpoint mode and routes them
  // to the plain read-then-quiz screen instead), so startQuizSession
  // falls through to its flat-quiz branch automatically. The "modules"
  // content here is just a pointer at the outside video, not a
  // narration of it — the actual video render block shows an "Open
  // Video" link for any course with videoUrl but no in-app video.
  hoursOfService: {
    label: 'Hours of Service Training',
    subtitle: 'Daily log rules, from the Hours of Service training video',
    passScore: 80,
    videoUrl: 'https://youtu.be/XgnlylSYsJI',
    modules: [
      {
        title: 'Before You Start',
        content: ['This quiz covers the Hours of Service training video — daily logs, duty statuses, and home terminal rules. Watch the video first, then come back and take the quiz below.'],
      },
    ],
    quiz: [
      { q: "When must the driver complete the information section on the daily log?", options: ['At the end of each week', 'At the start of each work shift', 'After completing the first trip of the day', 'Only when requested by a carrier'], correct: 1 },
      { q: 'Which of the following information must be included at the start of the log?', options: ["Driver's name, co-driver's name (if applicable), and vehicle information", 'Cargo weight, destination city, and fuel used', 'Number of rest breaks and total distance', 'Only odometer readings'], correct: 0 },
      { q: 'What does the home terminal refer to?', options: ['The province where the carrier is registered', "The driver's personal residence", 'The place of business where the driver normally reports for work', "The company's head office"], correct: 2 },
      { q: "Where is the driver's home terminal usually located?", options: ["At the carrier's main office designated to the Registrar of Motor Vehicle Services", 'At the place of business of the carrier where the driver regularly reports for duty', 'At the highway weigh station closest to the route', "At the driver's home address"], correct: 1 },
      { q: 'The daily grid in the log covers what time frame?', options: ['From 6:00 a.m. to 6:00 p.m.', 'From midnight to midnight', 'From start time to end time only', 'From 8:00 a.m. to 8:00 a.m.'], correct: 1 },
      { q: 'The grid is divided into four rows representing which duty statuses?', options: ['Driving, sleeping, resting, and eating', 'Off duty (not in sleeper), off duty in sleeper berth, driving, and on duty (not driving)', 'Driving, fueling, inspecting, and loading', 'Resting, standby, travel, and maintenance'], correct: 1 },
      { q: 'What is the purpose of the last column on the daily grid?', options: ['To record fuel stops and receipts', 'To write notes about mechanical issues', 'To total the hours spent in each duty status at the end of the workday', 'To record lunch break times only'], correct: 2 },
    ],
  },
  weightsAndDimensions: {
    label: 'Weights and Dimensions Training',
    subtitle: 'Legal limits, permits, and escort rules, from the Weights and Dimensions training video',
    passScore: 80,
    videoUrl: 'https://youtu.be/ro08ae5hIk8',
    modules: [
      {
        title: 'Before You Start',
        content: ['This quiz covers the Weights and Dimensions training video — legal limits, permits, axle weights, and escort vehicle rules. Watch the video first, then come back and take the quiz below.'],
      },
    ],
    quiz: [
      { q: 'What is the tare weight of a vehicle?', options: ['The weight of the vehicle including full cargo and passengers', 'The weight of the vehicle empty, without cargo or passengers', 'The weight of the vehicle plus trailer', 'The maximum legal weight allowed on the highway'], correct: 1 },
      { q: 'What are the maximum legal width and height for common commercial vehicles in Alberta?', options: ['2.9 m wide and 4.0 m high', '2.6 m wide and 4.15 m high', '3.0 m wide and 4.88 m high', '3.2 m wide and 5.0 m high'], correct: 1 },
      { q: 'Why does the provincial government issue permits for overweight or over-dimensional vehicles?', options: ['To generate extra revenue for the province', 'To ensure safety, protect infrastructure, and provide safe movement of large/heavy loads', 'To speed up deliveries for carriers', 'To reduce the need for inspections'], correct: 1 },
      { q: 'Why is axle weight distribution important?', options: ['To improve traction only', 'To avoid overloading axles and prevent damage to roads and bridges', 'To allow exceeding GVW limits for short distances', "It isn't important if total weight is under GVW"], correct: 1 },
      { q: 'Which of the following are requirements for escort vehicles (pilot cars) when accompanying over-dimensional loads?', options: ['Maintain 2-way radio communication with the truck at all times', 'A pilot vehicle must precede the load at a distance of 300–1000 meters', 'A trail vehicle must follow the load at a distance of 100–300 meters', 'All of the above'], correct: 3 },
      { q: 'Which of the following are equipment requirements for escort vehicles (pilot cars)?', options: ['3 approved warning devices', '3 warning flags for traffic marking and 1 warning flag per crew member', 'One reflective vest and one flashlight per crew member', 'All of the above'], correct: 3 },
      { q: "Road restrictions and bans may change irregularly, and it is the carrier's responsibility to know which routes have restrictions and to abide by them.", options: ['True', 'False'], correct: 0 },
      { q: 'Legal width, height, and length limits are the same in every Canadian province.', options: ['True', 'False'], correct: 1 },
      { q: 'Any over-dimensional load always requires an oversize permit.', options: ['True', 'False'], correct: 0 },
      { q: "Load securement rules don't matter if the vehicle is under GVW.", options: ['True', 'False'], correct: 1 },
      { q: 'Drivers must check clearances under bridges and overpasses for tall loads.', options: ['True', 'False'], correct: 0 },
    ],
  },
  preTripInspection: {
    label: 'Pre-Trip Inspection Training',
    subtitle: 'Full walk-around and air brake checks, from the Pre-Trip Inspection training video',
    passScore: 80,
    videoUrl: 'https://youtu.be/xP6C9o5Id-M',
    modules: [
      {
        title: 'Before You Start',
        content: ['This quiz covers the Pre-Trip Inspection training video — the full walk-around, coupling and uncoupling, and air brake checks. Watch the video first, then come back and take the quiz below.'],
      },
    ],
    quiz: [
      { q: 'According to the video workflow, what do they check before starting the under-the-hood inspection?', options: ['Air brake inspection', 'Documentation', 'In-cab inspection', '360° walk-around'], correct: 1 },
      { q: 'Wheel chocks should be placed how?', options: ['One behind each steer tire only', 'One in front of a drive tire only', 'One in front of and one behind a tire, sticking out ~1.5″', 'Two behind the same tire, flush with the tread'], correct: 2 },
      { q: 'When entering or exiting the cab, which safety method is emphasized?', options: ['Two-point contact', 'Three-point contact', 'Face away from the cab', 'Jump down carefully'], correct: 1 },
      { q: 'To confirm the tractor parking brakes are set, what should be true?', options: ['Red button in, yellow out', 'Yellow button in, red out', 'Both buttons in', 'Yellow button out (pulled)'], correct: 3 },
      { q: 'Which statement about trailer registration is stated in the video?', options: ['It expires annually on the plate month', 'It must be renewed every two years', 'It does not expire (continues)', "It's valid only with a fresh CVIP"], correct: 2 },
      { q: 'What is the minimum steer-tire tread depth mentioned during the under-hood/steer check?', options: ['1.6 mm', '2.0 mm', '3.2 mm', '4.0 mm'], correct: 2 },
      { q: 'During steer-axle checks, which combo indicates proper condition?', options: ['Rim cracked but tires fine', 'Even tread wear, no sidewall bulges, all lug nuts present', 'Minor oil on hub acceptable', 'Valve cap optional'], correct: 1 },
      { q: 'When uncoupling, what happens before pulling the tractor ahead?', options: ['Drop suspension, then lower landing gear', 'Lower landing gear until the feet touch the ground', 'Disconnect lines after moving the tractor 6″', 'Unlock fifth wheel after driving ahead'], correct: 1 },
      { q: 'After unlocking the fifth wheel and pulling ahead ~5–6″, what key height/weight check is done?', options: ['Check that the apron is bent', 'Confirm visible light between fifth wheel and trailer (landing gear holding weight)', 'Ensure no light between fifth wheel and trailer', 'Inflate airbags manually'], correct: 1 },
      { q: 'Before backing under to couple, what safety signal(s) are performed?', options: ['One horn honk only', 'Two horn honks and hazard lights on, plus a 360 walk-around', 'Four horn honks, no hazards', 'High beams on only'], correct: 1 },
      { q: 'Which is not part of verifying a proper couple after backing in?', options: ['Hear the latch sound and do a tug/torque test (twice)', 'Confirm fifth-wheel handle is fully in and locking arm visible', 'Leave lines disconnected until departure', 'Raise landing gear fully and secure the handle'], correct: 2 },
      { q: 'What is the main purpose of the 360 inspection after coupling?', options: ['To verify paperwork is correct', 'To ensure all exterior components, lights, and tires are safe and functional', 'To re-inspect the engine fluids', 'To check only the trailer floor'], correct: 1 },
      { q: 'For the air-brake pop-out test of the trailer air-supply valve (red), the button should pop out at approximately:', options: ['20–45 PSI', '50–90 PSI', '40–60 PSI (or higher)', '90–120 PSI'], correct: 2 },
      { q: 'Compressor health (air build-up) is tested from 50 to 90 PSI at ~1200 RPM and must complete within:', options: ['30 seconds', '1 minute', '2 minutes', '3 minutes'], correct: 3 },
      { q: 'Which combination for governor & leak tests is correct?', options: ['Cut-out 100–110 PSI; cut-in 10 PSI below; max 8 PSI drop in 2 min leak test', 'Cut-out 120–135 PSI; cut-in 20–25 PSI below; max 6 PSI drop in 2 min leak test', 'Cut-out 140–160 PSI; cut-in 10–15 PSI below; max 4 PSI drop', 'Cut-out 90–100 PSI; cut-in 5 PSI below; max 2 PSI drop'], correct: 1 },
    ],
  },
  ...ORIENTATION_AUTO_COURSES,
};
// Maps a JOB_HAZARDS key to its video course's key in TRAINING_COURSES,
// for the "Watch the video version" cross-link on that role's Job
// Hazards detail screen. Points at that role's orientation video now —
// the standalone Job Hazards videos it used to point at were retired in
// favor of folding hazards into orientation (see ORIENTATION_AUTO_COURSES
// above), so this just reuses the same 'orientation' + Role naming.
const JOB_HAZARD_COURSE_KEY = {};
ALL_JOB_HAZARD_ROLE_KEYS.forEach((jobKey) => {
  JOB_HAZARD_COURSE_KEY[jobKey] = 'orientation' + jobKey.charAt(0).toUpperCase() + jobKey.slice(1);
});
// Woodlands Training isn't a TRAINING_COURSES entry — it's an outside
// LMS course (see EXTERNAL_SAFETY_LINKS) with no quiz of its own, so
// there's no in-app video or quiz to track. It still belongs on the
// training checklist (invite form / assign-to-existing-employee)
// alongside everything else; completion is just self-reported once
// someone's actually finished it on the external site, using the same
// videoWatched record any other watch-only course uses (see
// isTrainingCourseComplete). Hours of Service, Weights and Dimensions,
// and Pre-Trip Inspection all started out here too, but each has its
// own real quiz now (see TRAINING_COURSES) — those live as regular
// flat-quiz courses instead, same as TDG, with `videoUrl` pointing at
// the outside video someone should watch first.
const EXTERNAL_TRAINING_COURSES = {
  woodlandsTraining: {
    label: 'Woodlands Training',
    description: "Completed on Vanderwell's outside training site — open it, finish the course there, then come back and mark it done here.",
    url: EXTERNAL_SAFETY_LINKS['Woodlands Training'].url,
  },
};

// Employer info required on every Certificate of Training (TDG Regulations
// Section 6.3(1)(a) — name and address of the employer's place of business).
// Used for both TDG (legally required fields) and WHMIS (issued the same
// way for consistency, though WHMIS itself doesn't mandate this format).
const TRAINING_EMPLOYER = {
  name: 'Harder Contracting Ltd.',
  address: 'Box 1486, La Crete, Alberta  T0H 2H0',
};
// Both courses renew every 3 years (36 months), matching the existing
// WHMIS renewal interval already used on the Training Matrix, and matching
// the TDG Regulations' own 36-month certificate validity for road vehicle
// transport (Section 6.5(b)).
const CERTIFICATE_VALID_YEARS = 3;
// Question pools for WHMIS's video checkpoints — several candidate
// questions per module instead of one fixed question, so a retake can
// genuinely draw a different question, not just the same one with its
// answers shuffled. WHMIS_CHECKPOINT_COUNTS below says how many get
// pulled from each module's pool per attempt (kept the same totals as
// before — 11 checkpoint questions across the course — just with real
// variety behind each slot now). Rote "which section is this in" style
// questions are deliberately left out — nobody's ever going to need that
// on the job, understanding what to actually do matters more.
const WHMIS_QUESTION_POOLS = {
  0: [
    { q: 'What are the three pillars of WHMIS?', options: ['Labels, SDS, and worker education/training', 'Fire extinguishers, first aid kits, and spill kits', 'PPE, ventilation, and storage', 'Supplier, employer, and government'], correct: 0 },
    { q: "What does WHMIS 2015 align Canada's system with internationally?", options: ['GHS, the Globally Harmonized System', 'ISO 9001', 'The National Building Code', 'OSHA (a US-only system)'], correct: 0 },
  ],
  1: [
    { q: 'Who is responsible for providing a compliant label and SDS for a hazardous product?', options: ['The worker', 'The supplier', 'The government', "No one — it's optional"], correct: 1 },
    { q: "What is a worker's basic right under WHMIS?", options: ['To know what hazardous products they work with and how to handle them safely', 'To refuse all chemical work permanently', 'To pick which SDS to follow', 'To skip training if experienced'], correct: 0 },
  ],
  2: [
    { q: 'What must a workplace label include at minimum?', options: ['Full 16-section SDS text', 'Product name, safe handling info, and a note to consult the SDS', 'Only the pictogram', "Nothing — workplace labels aren't required"], correct: 1 },
    { q: 'What should you do if you find an unlabelled container?', options: ["Smell it to guess what's inside", 'Use it carefully', "Don't use it — report it", 'Pour it out'], correct: 2 },
    { q: 'When do you need to make a workplace label?', options: ['Whenever a product is transferred into a different container', 'Only for products leaving the building', 'Never — only suppliers make labels', 'Only for flammable products'], correct: 0 },
  ],
  3: [
    { q: 'Which pictogram is used for a product that can kill in small amounts (acute toxicity)?', options: ['Exclamation Mark', 'Health Hazard', 'Skull and Crossbones', 'Corrosion'], correct: 2 },
    { q: 'How many WHMIS pictograms are there?', options: ['6', '8', '9', '12'], correct: 2 },
    { q: 'What pictogram would you expect on a container of diesel fuel?', options: ['Biohazard', 'Flame', 'Gas Cylinder', 'Exploding Bomb'], correct: 1 },
    { q: 'What does the Corrosion pictogram warn about?', options: ['Skin/eye damage or damage to metal', 'Radiation exposure', 'Loud noise', 'Slipping hazards'], correct: 0 },
    { q: 'What does the Health Hazard pictogram usually mean?', options: ['Serious health effects like organ damage or cancer risk', 'Minor skin irritation only', 'The product is flammable', 'The product is heavy'], correct: 0 },
  ],
  4: [
    { q: "Where can you find a product's SDS at Harder Contracting?", options: ["It doesn't exist on the app", 'The Safety page, under SDS Sheets', 'Only in a filing cabinet at head office', 'You have to call the supplier every time'], correct: 1 },
    { q: 'What does SDS stand for?', options: ['Safety Data Sheet', 'Standard Disposal System', 'Site Danger Summary', 'Supplier Delivery Slip'], correct: 0 },
    { q: "When should you check a product's SDS?", options: ['Before using it for the first time', 'Only after an accident', 'Only if the label is missing', "Never — the label's enough"], correct: 0 },
  ],
  5: [
    { q: 'Is it ever okay to mix two chemicals just because they\'re both handy?', options: ['Yes, always fine', 'No — some combinations create dangerous gases', "Only if they're the same color", 'Only outdoors'], correct: 1 },
    { q: 'How should hazardous products be stored?', options: ['The way the SDS specifies, away from incompatible materials', "Wherever there's empty space", 'All together for convenience', "It doesn't matter as long as it's indoors"], correct: 0 },
  ],
  6: [
    { q: "What's the right response to a chemical spill you're not sure how to handle?", options: ['Clean it up yourself no matter what', "Ignore it, it'll evaporate", "Report it and get help — don't handle it alone if it's large or unfamiliar", 'Cover it with anything nearby and walk away'], correct: 2 },
    { q: 'What should you always do after any exposure or spill, even a small one?', options: ['Report it, even if it seems minor', 'Ignore it if nobody saw', 'Only mention it if someone asks', 'Clean it up and say nothing'], correct: 0 },
  ],
};
// How many checkpoint questions get drawn from each module's pool per
// attempt (values are counts now, not fixed question indices — which
// specific questions fill those slots is decided fresh each attempt in
// startQuizSession). Kept as an array-of-placeholder-slots shape (a count
// N becomes an array of N slot markers) so buildCourseSlides' existing
// forEach-based slide construction doesn't need to change — only WHICH
// question occupies each slot varies now, never how many slides exist,
// which is what keeps the audio-narration chain and the on-screen slide
// list guaranteed to agree on slide count even though it's built from two
// separate closures (see buildCourseSlides' comment for why that matters).
// TDG's own per-module question pools, same idea as WHMIS_QUESTION_POOLS
// above — several candidates per module so a retake genuinely varies.
// The old flat 10-question quiz's content is folded in here (nothing
// lost), plus a couple of new questions to round out modules 0 and 4
// which the flat quiz hadn't covered directly. 9 checkpoint questions
// across the course (vs WHMIS's 11) — module 1 (the 9 classes) and
// module 3 (placards) are TDG's densest content, so they draw 2 each.
const TDG_QUESTION_POOLS = {
  0: [
    { q: 'What does the TDGR (Transportation of Dangerous Goods Regulations) govern?', options: ['How dangerous goods are handled, offered for transport, and transported on Canadian roads', 'Only international shipping by sea', 'Warehouse storage only', 'Nothing — it\'s voluntary guidance'], correct: 0 },
    { q: 'At Harder Contracting, TDG mainly applies to which activity?', options: ['Office paperwork', 'Diesel fuel transport and hauling equipment/materials classified as dangerous goods', 'Payroll processing', 'Radio communication'], correct: 1 },
  ],
  1: [
    { q: 'What TDG class does diesel fuel fall under?', options: ['Class 8 — Corrosives', 'Class 3 — Flammable Liquids', 'Class 2 — Gases', 'Class 9 — Miscellaneous'], correct: 1 },
    { q: 'How many classes of dangerous goods are there under TDG?', options: ['6', '9', '12', '4'], correct: 1 },
    { q: 'What class covers corrosives like battery acid?', options: ['Class 8', 'Class 3', 'Class 1', 'Class 5'], correct: 0 },
  ],
  2: [
    { q: 'Where must the shipping document be kept while driving?', options: ['Mailed to the office later', 'Locked in a separate compartment', 'Within reach of the driver', 'It isn\'t required'], correct: 2 },
    { q: 'What must a dangerous goods shipping document show?', options: ['Shipping name, class, UN number, packing group, and quantity', 'Just the driver\'s name', 'Only the delivery address', 'Nothing specific — any note will do'], correct: 0 },
  ],
  3: [
    { q: 'What are placards?', options: ['Paperwork filed after delivery', 'Diamond-shaped safety marks showing the class of dangerous goods on board', 'A type of fire extinguisher', 'The driver\'s TDG certificate'], correct: 1 },
    { q: 'What should placards on a vehicle always match?', options: ['The driver\'s mood', 'Whatever was carried last month', 'What\'s actually being carried right now', 'The company logo'], correct: 2 },
    { q: 'On how many sides of the vehicle/trailer must placards be visible?', options: ['One', 'Two, front and back only', 'All four sides', 'None — placards are optional'], correct: 2 },
  ],
  4: [
    { q: 'When fueling machines in the field, what should you keep away from the fuel?', options: ['Ignition sources', 'Your gloves', 'The shipping document', 'Other workers'], correct: 0 },
    { q: 'Whose responsibility is it to know which TDG rules apply to a load (e.g. exemptions for small quantities)?', options: ['No one, it doesn\'t matter', 'The driver/employer — never just assume', 'The manufacturer of the fuel', 'The customer receiving the load'], correct: 1 },
  ],
  5: [
    { q: 'What should you do first in a dangerous goods incident like a spill or fire?', options: ['Try to fix it alone no matter the size', 'Get clear and ensure safety, then report to your supervisor', 'Leave the placards up and drive away', 'Wait until end of shift to mention it'], correct: 1 },
    { q: 'What is an ERAP?', options: ['A type of fuel additive', 'An Emergency Response Assistance Plan for higher-risk goods', 'A vehicle inspection form', 'A worker\'s TDG certificate number'], correct: 1 },
  ],
  6: [
    { q: 'Does this awareness course replace certified TDG training where it\'s legally required?', options: ['Yes, always', 'No — check with your supervisor about certification requirements for your role', 'Only for fuel truck drivers', 'Only if you pass with 100%'], correct: 1 },
    { q: 'Under TDG, what does being "trained" actually mean?', options: ['You watched a video once, any video', 'You understand the hazards and TDG requirements relevant to your specific duties', 'You own a truck', 'Nothing in particular — it\'s informal'], correct: 1 },
  ],
};
const COURSE_VIDEO_CHECKPOINTS = {
  whmis: { 0: [0], 1: [0], 2: [0, 1], 3: [0, 1, 2], 4: [0, 1], 5: [0], 6: [0] },
  tdg: { 0: [0], 1: [0, 1], 2: [0], 3: [0, 1], 4: [0], 5: [0, 1], 6: [0] },
  // Orientation videos (every value in ORIENTATION_AUTO_COURSES) are
  // watch-only — no quiz checkpoints — but still need a (empty) entry
  // here so the course list's click handler routes straight into the
  // video player instead of the read-then-quiz screen (see the click
  // handler's comment). Built for all 14 roles at once rather than
  // listed by hand.
  ...Object.keys(ORIENTATION_AUTO_COURSES).reduce((acc, k) => { acc[k] = {}; return acc; }, {}),
};
// Which courses draw checkpoint questions from a per-module pool (see
// startQuizSession) — keyed by course, so a future course's pools plug
// in the same way WHMIS's do.
const WHMIS_QUESTION_POOLS_BY_COURSE = {
  whmis: WHMIS_QUESTION_POOLS,
  tdg: TDG_QUESTION_POOLS,
};
// Worker training/certification matrix — restored from an earlier backup
// after being lost to an older-upload overwrite. Tracks license,
// WHMIS, TDG, first aid, and orientation dates per person with expiry
// warnings.
const TRAINING_MATRIX_FIELDS = [
  { key: 'dateOfHire', label: 'Date of Hire', type: 'date' },
  { key: 'licenseClass', label: "Driver's License — Class", type: 'text' },
  { key: 'licenseNumber', label: "Driver's License — Number", type: 'text' },
  { key: 'licenseExpiry', label: "Driver's License — Expiry", type: 'date', tracked: true },
  { key: 'driversAbstract', label: 'Drivers Abstract', type: 'text' },
  { key: 'orientationDate', label: 'H&S Orientation — Completion Date', type: 'date', renewalYears: 1 },
  { key: 'onJobTrainingDate', label: 'On-the-Job Training — Completion Date', type: 'date' },
  { key: 'firstAidExpiry', label: 'First Aid/CPR — Expiry Date', type: 'date', tracked: true },
  { key: 'tdgExpiry', label: 'TDG — Expiry Date', type: 'date', tracked: true },
  { key: 'whmisDate', label: 'WHMIS — Completion Date', type: 'date', renewalYears: 3 },
  { key: 'hazardIdDate', label: 'Hazard ID & Assessment Training — Completion Date', type: 'date' },
  { key: 'incidentInvestigationDate', label: 'Incident Investigation Training — Completion Date', type: 'date' },
  { key: 'inspectionTrainingDate', label: 'Inspection Training — Completion Date', type: 'date' },
];
// Which matrix group a new hire lands in, from the unit on their invite.
function trainingCategoryForUnitType(type) {
  return ({
    buncher: 'Heavy Equipment — Bunchers',
    skidder: 'Heavy Equipment — Skidders',
    processor: 'Heavy Equipment — Processors',
    loader: 'Heavy Equipment — Log Loaders',
  })[type] || 'Other Personnel';
}
const TRAINING_MATRIX_CATEGORIES = [
  'Management and Supervisory', 'Administrative/Sales',
  'Heavy Equipment — Bunchers', 'Heavy Equipment — Skidders', 'Heavy Equipment — Processors', 'Heavy Equipment — Log Loaders',
  'Other Personnel', 'Sub-Contractors',
];
// "Getting close to running out" = 60 days out — same heads-up window
// already used for the Fuel Tank Ledger reminders, for consistency.
function trainingFieldStatus(field, record) {
  const raw = record[field.key];
  if (!raw) return { status: 'none', dueDate: null };
  if (!field.tracked && !field.renewalYears) return { status: 'none', dueDate: raw };
  let dueDateStr = raw;
  if (field.renewalYears) {
    const d = new Date(raw);
    if (isNaN(d)) return { status: 'none', dueDate: raw };
    d.setFullYear(d.getFullYear() + field.renewalYears);
    dueDateStr = d.toISOString().slice(0, 10);
  }
  const due = new Date(dueDateStr);
  if (isNaN(due)) return { status: 'none', dueDate: raw };
  const days = (due.getTime() - Date.now()) / 86400000;
  if (days < 0) return { status: 'expired', dueDate: dueDateStr };
  if (days <= 60) return { status: 'expiringSoon', dueDate: dueDateStr };
  return { status: 'ok', dueDate: dueDateStr };
}
function trainingPersonStatus(record) {
  const statuses = TRAINING_MATRIX_FIELDS.filter((f) => f.tracked || f.renewalYears).map((f) => trainingFieldStatus(f, record).status);
  Object.values(record.courseExpiry || {}).forEach((d) => { if (d) statuses.push(trainingFieldStatus({ key: 'd', tracked: true }, { d }).status); });
  if (statuses.includes('expired')) return 'expired';
  if (statuses.includes('expiringSoon')) return 'expiringSoon';
  if (statuses.every((s) => s === 'none')) return 'none';
  return 'ok';
}
const TRAINING_STATUS_COLORS = { expired: '#E07A5F', expiringSoon: '#D9A441', ok: null, none: null };
// Course completions done inside the app (WHMIS, TDG, etc.) get written onto
// the person's matrix record automatically, and stay there until the course
// is finished again (or someone edits the date by hand). WHMIS and TDG also
// fill their existing matrix fields; TDG's field is an expiry date, so it
// gets the completion date + 3 years.
const COURSE_MATRIX_FIELD = {
  whmis: { field: 'whmisDate' },
  tdg: { field: 'tdgExpiry', addYears: 3 },
};
function courseLabelFor(key) {
  if (TRAINING_COURSES[key]) return TRAINING_COURSES[key].label || key;
  if (EXTERNAL_TRAINING_COURSES[key]) return EXTERNAL_TRAINING_COURSES[key].label || key;
  return key;
}
function nameTokens(name) {
  return String(name || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
}
// "Harder, Edward" matches "Edward Harder"; a missing/extra middle name still matches.
function sameTrainingPerson(a, b) {
  const x = nameTokens(a), y = nameTokens(b);
  if (x.length < 2 || y.length < 2) return x.join(' ') === y.join(' ') && x.length > 0;
  const [small, big] = x.length <= y.length ? [x, y] : [y, x];
  return small.every((t) => big.includes(t));
}
// One-time seed from Harder Contracting's existing training matrix PDF —
// name, role, category, license info, and date of hire came through
// clean. The rest of each person's certification dates (orientation,
// first aid, TDG, WHMIS, etc.) could NOT be reliably matched to the right
// column from that PDF — the source data has a different number of
// populated columns per person with no way to tell which ones were
// skipped, so guessing risked putting the wrong expiry date on the wrong
// certification. Those raw dates are preserved in each person's Notes
// field instead, to be sorted into the correct fields by hand once,
// rather than trusted automatically. A few entries also had dates that
// don't parse against the header's stated format at all (day-of-month or
// month values that don't exist) — noted in Notes for those people too.
const TRAINING_MATRIX_IMPORT_SEED = [
  {
    "name": "Harder, Edward",
    "role": "OWNER/Senior Manager",
    "category": "Management and Supervisory",
    "licenseClass": "5",
    "licenseNumber": "140251-117",
    "licenseExpiry": "2028-11-22",
    "notes": "Hire date from PDF (unparsed): 06/2014 | Unverified training/cert dates from PDF import (assign to correct fields above): 09/24/2027, 01/2024, 02/27/2025, 02/27/2025, 02/27/2025"
  },
  {
    "name": "Wolfe, Joseph",
    "role": "Supervisor",
    "category": "Management and Supervisory",
    "licenseClass": "1",
    "licenseNumber": "148400-559",
    "dateOfHire": "2022-10-01",
    "licenseExpiry": "2027-04-02",
    "notes": "Unverified training/cert dates from PDF import (assign to correct fields above): 10/01/2022, 09/24/2027, 11/24/2025, 01/2024, 02/27/2025, 02/27/2025, 02/27/2025"
  },
  {
    "name": "Neufeld, Joey",
    "role": "Health and Safety Coordinator",
    "category": "Management and Supervisory",
    "licenseClass": "1",
    "licenseNumber": "153416-342",
    "dateOfHire": "2023-01-02",
    "licenseExpiry": "2026-03-30",
    "notes": "Unverified training/cert dates from PDF import (assign to correct fields above): 01/02/2023, 01/02/2023, 08/19/2028, 7/1/2025, 08/05/2025, 12/16/2024, 01/07/2025, 12/16/2024"
  },
  {
    "name": "Neudorf, Ernest",
    "role": "Truck Supervisor",
    "category": "Management and Supervisory",
    "licenseClass": "5",
    "licenseNumber": "155321-946",
    "dateOfHire": "2025-11-17",
    "licenseExpiry": "2026-06-08",
    "notes": "Unverified training/cert dates from PDF import (assign to correct fields above): 11/17/2025, 11/17/2025, 01/28/2026"
  },
  {
    "name": "Harder, Anna",
    "role": "Office Admin/Payroll",
    "category": "Administrative/Sales",
    "licenseClass": "5",
    "licenseNumber": "142781-491",
    "dateOfHire": "2023-04-01",
    "licenseExpiry": "2029-05-28"
  },
  {
    "name": "Martens, Abram",
    "role": "",
    "category": "Heavy Equipment — Bunchers",
    "licenseClass": "5",
    "licenseNumber": "168930-212",
    "dateOfHire": "2026-02-16",
    "licenseExpiry": "2028-01-06",
    "notes": "Unverified training/cert dates from PDF import (assign to correct fields above): 2/19/2026, 2/19/2026, 02/14/2026"
  },
  {
    "name": "Neufeld, Wayne",
    "role": "",
    "category": "Heavy Equipment — Bunchers",
    "licenseClass": "5",
    "licenseNumber": "149751-703",
    "dateOfHire": "2024-10-16",
    "licenseExpiry": "2027-09-01",
    "notes": "Unverified training/cert dates from PDF import (assign to correct fields above): 10/14/2024, 10/14/2024"
  },
  {
    "name": "Wall, Kevin",
    "role": "",
    "category": "Heavy Equipment — Bunchers",
    "licenseClass": "5",
    "licenseNumber": "160660-270",
    "dateOfHire": "2023-10-16",
    "licenseExpiry": "2028-06-03",
    "notes": "Unverified training/cert dates from PDF import (assign to correct fields above): 10/23/2023, 10/23/2023"
  },
  {
    "name": "Friesen, Heinrich",
    "role": "",
    "category": "Heavy Equipment — Bunchers",
    "licenseClass": "5",
    "licenseNumber": "179247-754",
    "dateOfHire": "2026-02-16",
    "licenseExpiry": "2029-04-04",
    "notes": "Language Barrier | Unverified training/cert dates from PDF import (assign to correct fields above): 2/16/2026, 2/16/2026"
  },
  {
    "name": "Friesen, Ivan",
    "role": "",
    "category": "Heavy Equipment — Skidders",
    "licenseClass": "5",
    "licenseNumber": "147283-840",
    "dateOfHire": "2023-10-16",
    "notes": "Unverified training/cert dates from PDF import (assign to correct fields above): 10/30/2023, 10/30/2023, 01/2024"
  },
  {
    "name": "Wall, Paul",
    "role": "",
    "category": "Heavy Equipment — Skidders",
    "licenseClass": "5",
    "licenseNumber": "174285-791",
    "dateOfHire": "2024-12-19",
    "licenseExpiry": "2026-10-27",
    "notes": "Unverified training/cert dates from PDF import (assign to correct fields above): 12/19/2024, 12/19/2024, 01/28/2026"
  },
  {
    "name": "Wall, P Martin",
    "role": "",
    "category": "Heavy Equipment — Skidders",
    "licenseClass": "5",
    "licenseNumber": "171356-140",
    "dateOfHire": "2025-10-30",
    "licenseExpiry": "2029-12-16",
    "notes": "Unverified training/cert dates from PDF import (assign to correct fields above): 10/30/2025, 10/30/2025, 10/28/2028"
  },
  {
    "name": "Friesen, Corny W",
    "role": "",
    "category": "Heavy Equipment — Skidders",
    "licenseClass": "3",
    "licenseNumber": "168517-472",
    "dateOfHire": "2025-12-09",
    "licenseExpiry": "2028-01-03",
    "notes": "Unverified training/cert dates from PDF import (assign to correct fields above): 12/9/2025, 12/9/2025, 12/9/2028"
  },
  {
    "name": "Dyck, Jerome",
    "role": "",
    "category": "Heavy Equipment — Skidders",
    "licenseClass": "5",
    "licenseNumber": "175551-944",
    "dateOfHire": "2025-12-01",
    "licenseExpiry": "2027-10-21",
    "notes": "Unverified training/cert dates from PDF import (assign to correct fields above): 12/1/2025, 12/1/2025, 11/30/2028"
  },
  {
    "name": "Friesen, Raymond",
    "role": "",
    "category": "Heavy Equipment — Skidders",
    "licenseClass": "5",
    "licenseNumber": "170312-714",
    "dateOfHire": "2023-12-04",
    "notes": "Unverified training/cert dates from PDF import (assign to correct fields above): 12/7/2023, 12/7/2023, 9/24/2027, 01/2024"
  },
  {
    "name": "Letkeman, David JR",
    "role": "",
    "category": "Heavy Equipment — Processors",
    "licenseClass": "5",
    "licenseNumber": "164294-662",
    "dateOfHire": "2025-10-07",
    "notes": "Unverified training/cert dates from PDF import (assign to correct fields above): 10/7/2025, 10/7/2025, 1/11/2027"
  },
  {
    "name": "Friesen, David",
    "role": "",
    "category": "Heavy Equipment — Processors",
    "licenseClass": "5",
    "licenseNumber": "174194-829",
    "dateOfHire": "2025-10-01",
    "licenseExpiry": "2030-08-08",
    "notes": "Unverified training/cert dates from PDF import (assign to correct fields above): 10/01/2025, 10/01/2025"
  },
  {
    "name": "Frissen, Jaren",
    "role": "",
    "category": "Heavy Equipment — Processors",
    "licenseClass": "5",
    "licenseNumber": "174130-765",
    "dateOfHire": "2026-02-16",
    "licenseExpiry": "2027-08-30",
    "notes": "Unverified training/cert dates from PDF import (assign to correct fields above): 02/16/2026, 02/16/2026"
  },
  {
    "name": "Wall, Simon",
    "role": "",
    "category": "Heavy Equipment — Log Loaders",
    "licenseClass": "1",
    "licenseNumber": "10007221139535",
    "dateOfHire": "2024-10-29",
    "notes": "License expiry from PDF (unparsed): 9/13/2034 | Unverified training/cert dates from PDF import (assign to correct fields above): 10/29/2024, 10/29/0202, 08/27/2028"
  },
  {
    "name": "Peters, Jonathon",
    "role": "",
    "category": "Heavy Equipment — Log Loaders",
    "licenseClass": "5",
    "licenseNumber": "149157-596",
    "dateOfHire": "2025-12-15",
    "licenseExpiry": "2026-04-28",
    "notes": "Unverified training/cert dates from PDF import (assign to correct fields above): 12/15/1025, 12/15/2025, 01/13/2029"
  },
  {
    "name": "Wolfe, Matthew",
    "role": "",
    "category": "Heavy Equipment — Log Loaders",
    "licenseClass": "5",
    "licenseNumber": "166695-643",
    "dateOfHire": "2026-01-20",
    "notes": "License expiry from PDF (unparsed): 1/20/2026 | Unverified training/cert dates from PDF import (assign to correct fields above): 1/20/2026, 01/23/2029"
  },
  {
    "name": "Driedger, Ronnie",
    "role": "",
    "category": "Heavy Equipment — Log Loaders",
    "licenseClass": "5",
    "licenseNumber": "149238-792",
    "dateOfHire": "2026-01-20",
    "licenseExpiry": "2027-08-13",
    "notes": "Unverified training/cert dates from PDF import (assign to correct fields above): 1/20/2026, 1/20/2026, 01/16/2029"
  },
  {
    "name": "Wolfe, Willy",
    "role": "Mechanic",
    "category": "Other Personnel",
    "licenseClass": "5",
    "licenseNumber": "160551-339",
    "dateOfHire": "2023-10-16",
    "notes": "License expiry from PDF (unparsed): 01/27/2027 | Unverified training/cert dates from PDF import (assign to correct fields above): 10/05/2023, 11/27/2024, 9/24/2027, 01/2024"
  },
  {
    "name": "Schmidt, Philip",
    "role": "Cat",
    "category": "Other Personnel",
    "licenseClass": "5",
    "licenseNumber": "155936-230",
    "dateOfHire": "2022-09-12",
    "licenseExpiry": "2028-11-06",
    "notes": "Unverified training/cert dates from PDF import (assign to correct fields above): 09/12/2022, 09/12/2022, 9/24/2027, 01/2024"
  },
  {
    "name": "Harder, Mason",
    "role": "Fuel up guy",
    "category": "Other Personnel",
    "licenseClass": "1",
    "licenseNumber": "173833-542",
    "dateOfHire": "2023-04-01",
    "licenseExpiry": "2027-03-08",
    "notes": "Unverified training/cert dates from PDF import (assign to correct fields above): 01/07/2025, 01/07/2025, 5/11/2027, 11/23/2028, 11/23/2028"
  },
  {
    "name": "Friesen, George",
    "role": "Mechanic",
    "category": "Other Personnel",
    "licenseClass": "1",
    "licenseNumber": "151508-876",
    "dateOfHire": "2025-11-17",
    "licenseExpiry": "2030-06-05",
    "notes": "Unverified training/cert dates from PDF import (assign to correct fields above): 11/17/2025, 11/07/2025, 2/1/2028, 11/17/2028"
  },
  {
    "name": "Enns, Melissa",
    "role": "Cook",
    "category": "Other Personnel",
    "licenseClass": "5",
    "licenseNumber": "169217-486",
    "dateOfHire": "2024-11-02",
    "notes": "License expiry from PDF (unparsed): 7/28/2028 | Unverified training/cert dates from PDF import (assign to correct fields above): 11/02/2024, 11/02/2024, 5/5/2027"
  },
  {
    "name": "Enns, Rosalee",
    "role": "Cook",
    "category": "Other Personnel",
    "licenseClass": "5",
    "licenseNumber": "170487-409",
    "dateOfHire": "2024-11-02",
    "licenseExpiry": "2029-12-09",
    "notes": "Unverified training/cert dates from PDF import (assign to correct fields above): 11/02/2024, 11/02/2024"
  },
  {
    "name": "Bergen, David",
    "role": "Grader",
    "category": "Other Personnel",
    "licenseClass": "5",
    "licenseNumber": "164419-756",
    "dateOfHire": "2026-03-02",
    "licenseExpiry": "2029-10-17",
    "notes": "Unverified training/cert dates from PDF import (assign to correct fields above): 03/02/2026, 03/02/2026"
  },
  {
    "name": "Peters, Mark",
    "role": "Mechanic",
    "category": "Other Personnel",
    "licenseClass": "5",
    "licenseNumber": "167403-229",
    "dateOfHire": "2025-12-10",
    "licenseExpiry": "2028-03-07",
    "notes": "Unverified training/cert dates from PDF import (assign to correct fields above): 12/10/2025, 12/10/2025, 12/10/2028"
  },
  {
    "name": "Friesen, Justin",
    "role": "Excavator",
    "category": "Other Personnel",
    "licenseClass": "5",
    "licenseNumber": "168477-446",
    "dateOfHire": "2025-01-07",
    "licenseExpiry": "2029-01-26",
    "notes": "Unverified training/cert dates from PDF import (assign to correct fields above): 01/07/2025, 01/07/2025, 1/6/2029"
  },
  {
    "name": "Martens, Keith",
    "role": "CAT",
    "category": "Other Personnel",
    "licenseClass": "5",
    "licenseNumber": "174743-765",
    "dateOfHire": "2025-11-24",
    "licenseExpiry": "2027-03-13",
    "notes": "Unverified training/cert dates from PDF import (assign to correct fields above): 11/24/2025, 11/24/2025, 11/23/2028"
  },
  {
    "name": "Zacharias, Ernie",
    "role": "Processor",
    "category": "Sub-Contractors",
    "licenseClass": "5",
    "licenseNumber": "167497-320",
    "dateOfHire": "2025-11-24",
    "licenseExpiry": "2026-12-01",
    "notes": "Unverified training/cert dates from PDF import (assign to correct fields above): 11/24/2025, 11/28/2025"
  },
  {
    "name": "Jeff Teichroeb",
    "role": "Jeff Zacharias - Processor",
    "category": "Sub-Contractors",
    "licenseClass": "1",
    "licenseNumber": "167478-346",
    "dateOfHire": "2024-10-15",
    "licenseExpiry": "2027-03-29",
    "notes": "Unverified training/cert dates from PDF import (assign to correct fields above): 10/15/2023, 10/15/2023, 9/24/2027"
  },
  {
    "name": "Jeff Teichroeb",
    "role": "Paul Banman - Processor",
    "category": "Sub-Contractors",
    "licenseClass": "5",
    "licenseNumber": "175530-229",
    "dateOfHire": "2024-10-15",
    "licenseExpiry": "2028-05-17",
    "notes": "Unverified training/cert dates from PDF import (assign to correct fields above): 10/15/2024, 10/15/2024"
  }
];

// Inspection types living in the Safety > Inspections dropdown. Only 'yard'
// has a real digitized form so far — the rest show a "coming soon" state
// until those forms are provided, so the menu itself doesn't need to change
// shape as each one gets built.
const SAFETY_INSPECTION_TYPES = [
  { key: 'yard', label: 'Yard Inspections', bySite: true },
  { key: 'vehicle', label: 'Vehicle Inspections', bySite: false },
  { key: 'equipment', label: 'Equipment Inspections', bySite: false },
  { key: 'fuelTank', label: 'Fuel Tank Ledgers', bySite: false },
];
// Matches the "Incident Investigation Report Form" reference exactly — one
// unified report, not separate folders per type. "Type" (Incident / Near
// Miss / Property Damage / Vehicle Collision / Fire / Other) is a
// check-all-that-apply field INSIDE the form, same as the paper version —
// there's no more "Accident" bucket, since the reference form doesn't have
// one either.
const INCIDENT_TYPE_OPTIONS = ['Incident', 'Near Miss', 'Property Damage', 'Vehicle Collision', 'Fire', 'Other'];
// Swapped out for Harder Contracting's own operation — the reference form
// was written for a sawmill (planer, chip truck, pellet plant...), none of
// which apply here. This is sites plus the same machine/vehicle type
// wording already used elsewhere in the app (Buncher, Skidder, Fuel
// Truck, etc.), so it stays consistent with how units are labelled
// everywhere else instead of introducing new terminology.
const INCIDENT_LOCATION_OPTIONS = [
  'Woodlands', 'Road/Cutline', 'Highway', 'Camp Yard', 'Shop Yard', 'Sawmill Yard', 'Office',
  'Buncher', 'Processor', 'Skidder', 'Log Loader', 'Crawler', 'Grader', 'Winch Truck', 'Fuel Truck',
  'Service Truck', 'Pickup', 'Trailer', 'Light Tower', 'Other',
];
const INJURY_ILLNESS_OPTIONS = ['Fatality', 'Lost Time Incident', 'Medical Aid', 'First Aid', 'Modified Work'];
const OCCURRENCE_TYPE_OPTIONS = ['Struck By', 'Struck Against', 'Caught In/on/between', 'Exposure', 'Fall to lower level', 'Over Exertion', 'Other'];
const CONTACT_WITH_OPTIONS = ['Heat/Cold', 'Electricity', 'Pressure', 'Chemical', 'Fire', 'Noise', 'Radiation', 'Other'];
const UNSAFE_ACTS_OPTIONS = ['Operating Without Authority', 'Unsafe Loading/Unloading', 'Failure to Wear Proper PPE', 'Failure to Warn Properly', 'Failure to Secure Properly', 'Unsafe Position or Posture', 'Horseplay', 'Inadequate Lighting', 'Working at Unsafe Speed', 'Hazardous Personal Attire', 'Servicing Operating Equipment', 'Using Defective Tools', 'Using Defective Equipment', 'Working on Moving Equipment', 'Improper Lifting', 'Other'];
const UNSAFE_CONDITIONS_OPTIONS = ['Inadequate Guards/Barriers', 'Improper or Inadequate PPE', 'Defective Tools or Equipment', 'Defective Materials', 'Congested Work Area', 'Inadequate Warning Systems', 'Poor Housekeeping', 'Extreme Temperature(s)', 'Inadequate Lighting', 'Hazardous Environmental Conditions', 'Fire Hazard', 'Explosion Hazard', 'Unsafe Job Design', 'Extreme Weather Conditions', 'Unsafe Mobile Equipment', 'Hazardous Procedure', 'Noise Exposure', 'Radiation Exposure', 'Other'];
const PERSONAL_FACTORS_OPTIONS = ['Inadequate Physical Capability', 'Inadequate Mental Capability', 'Physical Stress', 'Mental Stress', 'Lack of Knowledge', 'Lack of Skill', 'Improper Motivation', 'Abuse or Misuse of Equipment'];
const JOB_FACTORS_OPTIONS = ['Inadequate Leadership or Supervision', 'Inadequate Engineering Controls', 'Inadequate Purchasing', 'Inadequate Maintenance', 'Inadequate Tools or Equipment', 'Inadequate Work Standards', 'Wear and Tear', 'Other'];
const ROOT_CAUSES_OPTIONS = ['Management Commitment', 'Leadership Training', 'Planned Inspections', 'Preventive Maintenance', 'Hazard Identification', 'Safe Work Practices and Procedures', 'Inadequate Previous Investigation', 'Emergency Preparedness and Response', 'Company Safety Rules', 'Worker Knowledge & Skill Training', 'Personal Protective Equipment (PPE)', 'Personal or Group Communications', 'Hygiene and Sanitation', 'Hiring & Placement Standards'];
const PREVENTION_OPTIONS = ['Training/Retraining', 'Job procedure/design changes', 'Equipment repair or replacement', 'Hazard Identification and Analysis', 'Improved Hazard Controls', 'Supervisory Communication', 'Improve Safety Inspection Process', 'Reassignment of Involved Worker', 'Facilities Layout Review and Redesign', 'Installation of Safety Guards/Barriers', 'Safe work procedure reviewed and revised', 'Other'];
// Matches the sign-off table at the bottom of the reference form exactly.
// The reporter's own signature is auto-tagged 'Employee' at submission, so
// that one's usually already checked off by the time anyone looks.
const INCIDENT_EXPECTED_SIGNERS = ['Employee', 'Supervisor', 'Management', 'H&S Coordinator'];
function incidentSignersStatus(record) {
  const signedRoles = (record.signatures || []).map((s) => (s.role || '').trim().toLowerCase());
  const missing = INCIDENT_EXPECTED_SIGNERS.filter((role) => !signedRoles.includes(role.toLowerCase()));
  return { total: INCIDENT_EXPECTED_SIGNERS.length, signedCount: INCIDENT_EXPECTED_SIGNERS.length - missing.length, missing, complete: missing.length === 0 };
}
// Reports saved before multi-person support only have the old flat fields
// (record.lastName, record.department, etc.) rather than an employees
// array — this wraps those into a one-person array so older reports still
// display and print correctly instead of showing blank.
function incidentReportEmployees(record) {
  if (record.employees && record.employees.length > 0) return record.employees;
  if (record.lastName || record.firstName || record.department || record.occupation) {
    return [{
      lastName: record.lastName, firstName: record.firstName, initial: record.initial,
      equipmentOperator: record.equipmentOperator, equipmentNum: record.equipmentNum, companyName: record.companyName,
      department: record.department, occupation: record.occupation, supervisor: record.supervisor,
    }];
  }
  return [];
}
// Matches Harder Contracting's paper "Work Site Inspection Form" exactly —
// same section order, same item wording, so a filled-out digital copy reads
// the same as the paper one it replaces. Every item gets an OK / Req. Att.
// choice; a note box only appears once something's flagged as needing
// attention, same as how the paper form leaves that column blank otherwise.
const YARD_INSPECTION_SECTIONS = [
  { name: 'Administration', items: [
    'Manuals, Information, & Regulations Accessible',
    'Policies Posted',
    'Camp/Site ERP Posted',
    'Training Up to Date & Posted',
  ]},
  { name: 'Camp Building', items: [
    'Exits – Marked, Adequate Lighting, No Obstructions',
    'Lights & Outlets',
    'Domestic Garbage Disposal',
    'Storage of Supplies',
    'General Camp Housekeeping',
    'Fire Alarm System/Suppression/Smoke Detectors',
    'Fire Extinguishers',
    'Evacuation Plan',
  ]},
  { name: 'First Aid Supplies & ETV Unit', items: [
    'Kit Size/Equipment as per legislation',
    'Eyewash',
    'First Aid Records (Confidential)',
    'ETV Parked in Strategic Location/Started Regularly',
    'Clean and Orderly',
  ]},
  { name: 'Parts/Tool Vans', items: [
    'Entry/Exit/Lighting/Ventilation',
    'Fire Extinguishers (Charged/Certified)',
    'Power Cords/Tools Condition',
    'Emergency Phone Numbers/ERP',
    'MSDS',
    'Signage',
    'General Housekeeping (slip, trip, fall hazards, surfaces, etc.)',
    'Guards on Bench Grinders',
    'Properly Secured Oxygen/Acetylene Bottles',
    'Safety Glasses/Goggles/Face Shield Readily Available',
  ]},
  { name: 'Yards/Grounds', items: [
    'Lighting',
    'Overhead Hazards Marked',
    'Generator System Operable (Hearing Protection)',
    'Blocking of Camp, Sleeper Units',
    'Hazards are Marked (Tanks, Waste Water Pit, etc.)',
  ]},
  { name: 'Hazardous Materials Storage', items: [
    '45 Gallon Spill Kit on Site – Maintained and Accessible',
    'MSDS Up to Date and Accessible',
    'Fire Extinguishers Charged and Certified',
    'No Smoking Signs Posted at Appropriate Locations',
    'Used Spill Pads Proper Disposal',
    'Used Oil/Filters/Containers (Labeling & Containment)',
    'Tanks Stored 100 meters+ from Water Sources',
    'Fuel Nozzles & Valves in Good Working Condition',
    'All Valves Shut Off When Not in Use',
    'Secondary Containment Where Required',
    'All Controlled Products Labeled or Placarded',
  ]},
];

