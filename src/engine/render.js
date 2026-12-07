import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// 색수차 + 필름 그레인 (가볍게)
const GradeShader = {
	uniforms: { tDiffuse: { value: null }, time: { value: 0 }, aberration: { value: 0.0006 }, grain: { value: 0.035 }, hurt: { value: 0 } },
	vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
	fragmentShader: `uniform sampler2D tDiffuse; uniform float time, aberration, grain, hurt; varying vec2 vUv;
		float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
		void main(){
			vec2 c = vUv - 0.5; float d = dot(c,c);
			vec2 o = c * (aberration + hurt*0.004) * (1.0 + d*6.0);
			vec4 col = vec4(texture2D(tDiffuse, vUv+o).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv-o).b, 1.0);
			col.rgb += (h(vUv*vec2(1920.,1080.)+time) - 0.5) * grain;
			col.rgb *= 1.0 - smoothstep(0.18, 0.62, d) * 0.55;
			col.r += hurt * smoothstep(0.05, 0.4, d) * 0.5;
			gl_FragColor = col;
		}`,
};

export function createRenderer(canvas) {
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
	renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
	renderer.setSize(window.innerWidth, window.innerHeight);
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFShadowMap;
	renderer.toneMapping = THREE.ACESFilmicToneMapping;
	renderer.toneMappingExposure = 1.0;
	renderer.outputColorSpace = THREE.SRGBColorSpace;

	const pmrem = new THREE.PMREMGenerator(renderer);
	const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

	const scene = new THREE.Scene();
	const gunScene = new THREE.Scene();
	const camera = new THREE.PerspectiveCamera(85, window.innerWidth / window.innerHeight, 0.05, 700);
	const gunCamera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.01, 10);
	scene.add(camera);
	gunScene.environment = envTex; gunScene.environmentIntensity = 0.45;
	gunScene.add(new THREE.HemisphereLight(0xffffff, 0x333344, 0.45));
	const gunKey = new THREE.DirectionalLight(0xffffff, 1.1); gunKey.position.set(1, 2, 1); gunScene.add(gunKey);

	const composer = new EffectComposer(renderer);
	const scenePass = new RenderPass(scene, camera);
	const gunPass = new RenderPass(gunScene, gunCamera);
	gunPass.clear = false; gunPass.clearDepth = true;
	const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.32, 0.5, 0.9);
	const grade = new ShaderPass(GradeShader);
	composer.addPass(scenePass); composer.addPass(gunPass); composer.addPass(bloom); composer.addPass(new OutputPass()); composer.addPass(grade);

	function resize() {
		const w = window.innerWidth, h = window.innerHeight;
		renderer.setSize(w, h); composer.setSize(w, h);
		camera.aspect = gunCamera.aspect = w / h;
		camera.updateProjectionMatrix(); gunCamera.updateProjectionMatrix();
	}
	window.addEventListener('resize', resize);

	return { renderer, scene, gunScene, camera, gunCamera, composer, bloom, grade, envTex,
		render(dt) { grade.uniforms.time.value += dt * 60; composer.render(dt); } };
}
