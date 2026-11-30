@tool
extends EditorScenePostImport
# Parchment transmits light: a solid shadow hull would black out half the ceiling.
func _post_import(scene:Node)->Object:
	var shade=scene.find_child("LitShade",true,false) as MeshInstance3D
	if shade:shade.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return scene
