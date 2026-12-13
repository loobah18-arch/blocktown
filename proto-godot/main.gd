extends Node3D
## PROTOTYPE (proto/godot): the opening beats of a blocktown episode built and
## rendered natively in Godot (Movie Maker offline capture, fixed delta).
## Three hard-cut shots: keeper close-up, gate wide (keeper points), hero close-up.

var t_global := 0.0
var keeper := {}
var hero := {}
var clouds: Array = []
var birds: Array = []
var cam: Camera3D
var caption_label: RichTextLabel
var font: Font

const SHOTS := [
	{
		"t0": 0.0, "t1": 2.4, "speaker": "keeper",
		"line": "In this town, anything that hits the ground belongs to Mister Buck.",
	},
	{
		"t0": 2.4, "t1": 4.4, "speaker": "keeper",
		"line": "So nobody drops anything. Not once.",
	},
	{
		"t0": 4.4, "t1": 6.0, "speaker": "hero",
		"line": "And me? I live on the roof.",
	},
]
var last_caption_key := ""


func _mat(c: Color, rough := 0.9) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = c
	m.roughness = rough
	return m


func _box(parent: Node, pos: Vector3, size: Vector3, color: Color, rot := Vector3.ZERO) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = size
	mi.mesh = bm
	mi.material_override = _mat(color)
	mi.position = pos
	mi.rotation = rot
	parent.add_child(mi)
	return mi


func _cyl(parent: Node, pos: Vector3, r_top: float, r_bot: float, height: float, color: Color) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = r_top
	cm.bottom_radius = r_bot
	cm.height = height
	cm.radial_segments = 10
	mi.mesh = cm
	mi.material_override = _mat(color)
	mi.position = pos
	parent.add_child(mi)
	return mi


func _ball(parent: Node, pos: Vector3, radius: float, color: Color, scl := Vector3.ONE) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = radius
	sm.height = radius * 2.0
	sm.radial_segments = 12
	sm.rings = 8
	mi.mesh = sm
	mi.material_override = _mat(color)
	mi.position = pos
	mi.scale = scl
	parent.add_child(mi)
	return mi


func _ready() -> void:
	font = load("res://assets/Anton-Regular.ttf")
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-52, -38, 0)
	sun.light_energy = 1.25
	add_child(sun)
	var we := WorldEnvironment.new()
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.45, 0.72, 0.95)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.75, 0.85, 1.0)
	env.ambient_light_energy = 0.7
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	we.environment = env
	add_child(we)
	cam = Camera3D.new()
	cam.fov = 50.0
	cam.current = true
	add_child(cam)
	_build_town()
	keeper = _build_actor(Vector3(-1.5, 0, -1.6), Color("#2a2a33"), Color("#2a2a33"), Color("#f0b98a"), "tophat", Color("#ffcf3f"), true)
	hero = _build_actor(Vector3(1.2, 0, 3.0), Color("#2f4a6b"), Color("#1e2533"), Color("#f1c27d"), "cap", Color("#2f4a6b"), false)
	_build_actor(Vector3(-2.4, 0, 1.2), Color("#c0392b"), Color("#264653"), Color("#e0a97c"), "bob", Color("#3b2314"), false)
	_build_actor(Vector3(0.2, 0, 1.6), Color("#2e8b57"), Color("#1e2533"), Color("#b98159"), "spiky", Color("#1f1a17"), false)
	_build_actor(Vector3(2.8, 0, 1.0), Color("#e07a5f"), Color("#2b2f3a"), Color("#8d5a3b"), "bun", Color("#6b4226"), false)
	_build_captions()


func _build_captions() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	caption_label = RichTextLabel.new()
	caption_label.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	caption_label.offset_top = -150
	caption_label.offset_bottom = -30
	caption_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	caption_label.autowrap_mode = TextServer.AUTOWRAP_OFF
	caption_label.fit_content = true
	caption_label.scroll_active = false
	caption_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	caption_label.add_theme_constant_override("line_separation", 4)
	caption_label.bbcode_enabled = true
	caption_label.normal_font = font
	caption_label.normal_font_size = 44
	caption_label.add_theme_constant_override("outline_size", 12)
	caption_label.add_theme_color_override("font_outline_color", Color(0.05, 0.04, 0.03))
	caption_label.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.4))
	caption_label.add_theme_constant_override("shadow_offset_x", 2)
	caption_label.add_theme_constant_override("shadow_offset_y", 3)
	layer.add_child(caption_label)


func _build_town() -> void:
	# ground + plaza + road
	_box(self, Vector3(0, -0.06, 0), Vector3(300, 0.12, 300), Color("#79b457"))
	_box(self, Vector3(0, 0.0, -2), Vector3(26, 0.08, 20), Color("#d9d2c3"))
	for gx in range(-12, 13, 2):
		_box(self, Vector3(gx, 0.05, -2), Vector3(0.12, 0.02, 20), Color("#c3bba9"))
	for gz in range(-12, 9, 2):
		_box(self, Vector3(0, 0.05, gz), Vector3(26, 0.02, 0.12), Color("#c3bba9"))
	_box(self, Vector3(0, 0.01, -13.5), Vector3(110, 0.08, 9), Color("#4f525b"))
	for dx in range(-52, 52, 7):
		_box(self, Vector3(dx, 0.06, -13.5), Vector3(4, 0.03, 0.34), Color("#efe9d8"))
	# houses: body + prism roof
	var houses := [
		[-14.5, -2.5, 9.0, 7.2, 9.0, "#b9503a", "#ffe0a8"], [16.0, -1.5, 8.5, 6.4, 9.0, "#6d5280", "#d6c9f0"],
		[-19.0, -21.0, 9.0, 6.4, 8.0, "#b9503a", "#ffccb3"], [-9.0, -22.0, 8.0, 5.6, 7.0, "#7f4530", "#d6c9f0"],
		[0.5, -23.0, 8.5, 7.0, 7.5, "#3a6280", "#f5f1e2"], [10.0, -21.5, 9.0, 5.8, 8.0, "#6d5280", "#b9e0f0"],
		[20.0, -20.0, 8.0, 5.2, 7.0, "#a84a35", "#ffd2dd"],
	]
	for hs in houses:
		var g := Node3D.new()
		g.position = Vector3(hs[0], 0, hs[1])
		add_child(g)
		_box(g, Vector3(0, hs[3] * 0.5, 0), Vector3(hs[2], hs[3], hs[4]), Color(hs[6]))
		var roof := MeshInstance3D.new()
		var pm := PrismMesh.new()
		pm.size = Vector3(hs[2] * 1.14, hs[3] * 0.5, hs[4] * 1.14)
		roof.mesh = pm
		roof.material_override = _mat(Color(hs[5]))
		roof.position = Vector3(0, hs[3] + hs[3] * 0.25, 0)
		g.add_child(roof)
		_box(g, Vector3(0, hs[3] * 0.22, hs[4] * 0.5 + 0.04), Vector3(hs[2] * 0.19, hs[3] * 0.44, 0.12), Color("#6b4a33"))
	# roof house (hero's building, right side)
	var rh := Node3D.new()
	rh.position = Vector3(7.8, 0, -1)
	add_child(rh)
	_box(rh, Vector3(0, 1.775, 0), Vector3(6, 3.55, 6), Color("#f3dcbc"))
	_box(rh, Vector3(0, 3.65, 0), Vector3(6.35, 0.3, 6.35), Color("#c9705a"))
	# arch + sign
	var arch := Node3D.new()
	arch.position = Vector3(0, 0, -10.2)
	add_child(arch)
	for sx in [-1.0, 1.0]:
		_box(arch, Vector3(sx * 4.1, 2.7, 0), Vector3(0.8, 5.4, 0.8), Color("#f2e8d2"))
		_box(arch, Vector3(sx * 4.1, 5.25, 0), Vector3(1.05, 0.32, 1.05), Color("#d8c8a8"))
	_box(arch, Vector3(0, 4.1, 0), Vector3(7.6, 1.9, 0.36), Color("#f7efdc"))
	var sign := Label3D.new()
	sign.text = "IN THIS TOWN"
	sign.font = font
	sign.font_size = 96
	sign.pixel_size = 0.008
	sign.modulate = Color("#2a2118")
	sign.position = Vector3(0, 4.1, 0.25)
	arch.add_child(sign)
	# trees, lamps, benches
	for tp in [[-8.5, -6.5, 1.05], [8.5, -6.8, 1.0], [-4.5, 6.8, 0.9]]:
		var tg := Node3D.new()
		tg.position = Vector3(tp[0], 0, tp[1])
		tg.scale = Vector3.ONE * tp[2]
		add_child(tg)
		_cyl(tg, Vector3(0, 1.2, 0), 0.3, 0.38, 2.4, Color("#8b6142"))
		_ball(tg, Vector3(0, 3.2, 0), 1.6, Color("#4f9c48"))
		_ball(tg, Vector3(0.4, 4.2, 0.2), 1.2, Color("#62b356"))
	for lp in [[-5.2, 2.6], [5.2, 3.4], [-11.5, -7.5], [11.5, -7.5]]:
		_cyl(self, Vector3(lp[0], 2.1, lp[1]), 0.09, 0.12, 4.2, Color("#3d4450"))
		var bulb_mat := StandardMaterial3D.new()
		bulb_mat.albedo_color = Color("#fff6cf")
		bulb_mat.emission_enabled = true
		bulb_mat.emission = Color("#ffe9a8")
		var bulb := MeshInstance3D.new()
		var sm2 := SphereMesh.new()
		sm2.radius = 0.22
		sm2.height = 0.44
		bulb.mesh = sm2
		bulb.material_override = bulb_mat
		bulb.position = Vector3(lp[0] + 0.8, 4.0, lp[1])
		add_child(bulb)
	for bp in [[-3.4, 1.4], [2.6, 1.2]]:
		_box(self, Vector3(bp[0], 0.55, bp[1]), Vector3(2, 0.12, 0.7), Color("#b1764c"))
	# gold chest prop beside the hero
	var chest := Node3D.new()
	chest.position = Vector3(1.3, 0, 3.4)
	add_child(chest)
	_box(chest, Vector3(0, 0.38, 0), Vector3(1.2, 0.75, 0.9), Color("#f2b632"))
	_box(chest, Vector3(0, 0.82, 0), Vector3(1.26, 0.18, 0.96), Color("#ffd25e"))
	# clouds
	for i in 6:
		var cg := Node3D.new()
		var cx := -45.0 + float(i) * 16.0
		cg.position = Vector3(cx, 16.0 + float(i % 3) * 3.0, -40.0 + float(i % 4) * 6.0)
		add_child(cg)
		for j in 3:
			_ball(cg, Vector3(float(j - 1) * 2.2, 0, 0), 1.8, Color(1, 1, 1), Vector3(1, 0.6, 1))
		clouds.append(cg)
	# birds: flat V shapes flapping across the sky
	for i in 2:
		var bg2 := Node3D.new()
		bg2.position = Vector3(-30.0 + float(i) * 35.0, 11.0 + float(i) * 2.0, -18.0)
		add_child(bg2)
		var wings := []
		for sgn in [-1.0, 1.0]:
			var piv := Node3D.new()
			bg2.add_child(piv)
			_box(piv, Vector3(sgn * 0.45, 0, 0), Vector3(0.85, 0.05, 0.05), Color("#40506b"))
			wings.append(piv)
		birds.append({"g": bg2, "wings": wings, "ph": float(i) * 2.1, "base_x": bg2.position.x})


func _build_actor(pos: Vector3, shirt: Color, pants: Color, skin: Color, style: String, hair: Color, is_keeper: bool) -> Dictionary:
	var root := Node3D.new()
	root.position = pos
	add_child(root)
	var body := Node3D.new()
	root.add_child(body)
	var legs := []
	for side in [-1.0, 1.0]:
		var piv := Node3D.new()
		piv.position = Vector3(side * 0.19, 0.8, 0)
		body.add_child(piv)
		_box(piv, Vector3(0, -0.4, 0), Vector3(0.32, 0.8, 0.34), pants)
		_box(piv, Vector3(0, -0.75, 0.03), Vector3(0.34, 0.14, 0.42), Color("#22242b"))
		legs.append(piv)
	_box(body, Vector3(0, 1.275, 0), Vector3(0.92, 0.95, 0.44), shirt)
	if is_keeper:
		_box(body, Vector3(-0.36, 1.29, 0), Vector3(0.2, 0.9, 0.47), Color("#ffcf3f"))
		_box(body, Vector3(0.36, 1.29, 0), Vector3(0.2, 0.9, 0.47), Color("#ffcf3f"))
		_box(body, Vector3(0, 1.3, 0.23), Vector3(0.3, 0.6, 0.02), Color("#f7f3e8"))
	var arms := []
	for side in [-1.0, 1.0]:
		var piv2 := Node3D.new()
		piv2.position = Vector3(side * 0.58, 1.66, 0)
		body.add_child(piv2)
		_box(piv2, Vector3(0, -0.25, 0), Vector3(0.26, 0.5, 0.3), shirt)
		_box(piv2, Vector3(0, -0.68, 0), Vector3(0.24, 0.42, 0.28), skin)
		arms.append(piv2)
	var head_piv := Node3D.new()
	head_piv.position = Vector3(0, 1.72, 0)
	body.add_child(head_piv)
	_box(head_piv, Vector3(0, 0.33, 0), Vector3(0.66, 0.66, 0.66), skin)
	# face features as tiny 3D boxes on the front plane
	var eyes := []
	for sx in [-0.13, 0.13]:
		var e := _box(head_piv, Vector3(sx, 0.38, 0.34), Vector3(0.09, 0.13, 0.02), Color("#241a12"))
		eyes.append(e)
	var mouth := _box(head_piv, Vector3(0, 0.16, 0.34), Vector3(0.22, 0.05, 0.02), Color("#241a12"))
	if is_keeper:
		var brow := _box(head_piv, Vector3(-0.13, 0.52, 0.34), Vector3(0.2, 0.045, 0.02), Color("#241a12"))
		brow.rotation.z = 0.18
	# hair / hat
	if style == "tophat":
		_cyl(head_piv, Vector3(0, 0.72, 0), 0.34, 0.34, 0.55, Color("#1f1a17"))
		_cyl(head_piv, Vector3(0, 0.45, 0), 0.54, 0.54, 0.07, Color("#1f1a17"))
		_cyl(head_piv, Vector3(0, 0.52, 0), 0.36, 0.36, 0.1, Color("#c9a227"))
	elif style == "cap":
		_box(head_piv, Vector3(0, 0.68, 0), Vector3(0.72, 0.18, 0.72), hair)
		_box(head_piv, Vector3(0, 0.62, 0.45), Vector3(0.6, 0.06, 0.34), hair)
	elif style == "spiky":
		_box(head_piv, Vector3(0, 0.68, 0), Vector3(0.7, 0.16, 0.7), hair)
		for i in 5:
			_box(head_piv, Vector3(-0.24 + float(i) * 0.12, 0.86, 0), Vector3(0.1, 0.24, 0.1), hair)
	elif style == "bun":
		_box(head_piv, Vector3(0, 0.68, 0), Vector3(0.71, 0.16, 0.71), hair)
		_ball(head_piv, Vector3(0, 0.82, -0.28), 0.17, hair)
	else:
		_box(head_piv, Vector3(0, 0.68, 0), Vector3(0.72, 0.14, 0.74), hair)
		_box(head_piv, Vector3(-0.35, 0.5, 0), Vector3(0.07, 0.36, 0.7), hair)
		_box(head_piv, Vector3(0.35, 0.5, 0), Vector3(0.07, 0.36, 0.7), hair)
	var sc := 1.1 if is_keeper else 1.0
	root.scale = Vector3.ONE * sc
	return {"root": root, "body": body, "arms": arms, "legs": legs, "head_piv": head_piv, "eyes": eyes, "mouth": mouth}


func _current_shot(t: float) -> Dictionary:
	for sh in SHOTS:
		if t >= sh["t0"] and t < sh["t1"]:
			return sh
	return SHOTS[SHOTS.size() - 1]


func _process(delta: float) -> void:
	t_global += delta
	var t := t_global
	var sh := _current_shot(t)
	# camera per shot (hard cuts, same framing rules as the other engines)
	if sh["speaker"] == "keeper" and t < 2.4:
		cam.position = Vector3(-1.5, 2.35, 0.35)
		cam.look_at(Vector3(-1.5, 2.15, -1.6), Vector3.UP)
		cam.fov = 36.0
	elif sh["speaker"] == "keeper":
		cam.position = Vector3(0.8, 4.2, 9.2)
		cam.look_at(Vector3(0, 2.1, -7.5), Vector3.UP)
		cam.fov = 54.0
	else:
		cam.position = Vector3(1.2, 2.1, 5.4)
		cam.look_at(Vector3(1.2, 2.05, 3.0), Vector3.UP)
		cam.fov = 38.0
	# keeper points during the wide; blink + mouth talk cycles
	var blink := fmod(t, 3.1) > 2.95
	for a in [keeper, hero]:
		if a.is_empty():
			continue
		for e in a["eyes"]:
			e.scale.y = 0.15 if blink else 1.0
	var talk_on: bool = str(sh["speaker"]) == "keeper" and t < 4.4
	keeper["arms"][1].rotation.x = -1.5 if t >= 2.4 else 0.05
	keeper["mouth"].scale = Vector3(1.0, 3.0, 1.0) if talk_on and int(t * 9.0) % 3 != 0 else Vector3.ONE
	hero["body"].position.y = sin(t * 1.6) * 0.01
	hero["mouth"].scale = Vector3(1.0, 3.0, 1.0) if sh["speaker"] == "hero" and int(t * 9.0) % 3 != 0 else Vector3.ONE
	for c in clouds:
		c.position.x = fmod(c.position.x + delta * 0.4 + 55.0, 110.0) - 55.0
	for b in birds:
		var bg2: Node3D = b["g"]
		bg2.position.x = fmod(b["base_x"] + t * 2.4 + 60.0, 120.0) - 60.0
		var flap := 0.55 + sin(t * 9.0 + b["ph"]) * 0.5
		b["wings"][0].rotation.z = flap
		b["wings"][1].rotation.z = -flap
	# captions: words shown cumulatively, active word yellow (bbcode)
	var words: Array = (sh["line"] as String).split(" ")
	var dur := float(sh["t1"]) - float(sh["t0"])
	var local_t := t - float(sh["t0"])
	var active := int(local_t / dur * float(words.size()))
	active = clampi(active, 0, words.size() - 1)
	var parts := []
	for i in words.size():
		var wtxt: String = str(words[i]).to_upper()
		parts.append("[color=#ffd21f]" + wtxt + "[/color]" if i == active else wtxt)
	var key := str(sh["t0"]) + ":" + str(active)
	if key != last_caption_key:
		last_caption_key = key
		caption_label.text = " ".join(PackedStringArray(parts))
