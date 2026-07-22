import { FaceLandmarker as e, FilesetResolver as t, HandLandmarker as n } from "@mediapipe/tasks-vision";
//#region src/math.ts
function r(e, t = 0, n = 1) {
	return Math.min(n, Math.max(t, e));
}
function i(e, t) {
	return Math.abs(e) <= t ? 0 : e - Math.sign(e) * t;
}
var a = class {
	timeConstantSeconds;
	value;
	lastTimestamp = 0;
	constructor(e, t) {
		this.timeConstantSeconds = t, this.value = e;
	}
	next(e, t) {
		let n = this.lastTimestamp ? Math.min(Math.max((t - this.lastTimestamp) / 1e3, 0), .1) : .016;
		this.lastTimestamp = t;
		let r = 1 - Math.exp(-n / this.timeConstantSeconds);
		return this.value += (e - this.value) * r, this.value;
	}
	reset(e) {
		this.value = e, this.lastTimestamp = 0;
	}
};
//#endregion
//#region src/interaction.ts
function o() {
	return {
		grabbed: !1,
		dragActivated: !1,
		anchorX: null,
		lastX: null
	};
}
function s(e, t, n, a) {
	if (!t.detected || !t.pinch) return {
		state: o(),
		grabStarted: !1,
		dragging: !1,
		horizontalDragDelta: 0,
		grabReleased: e.grabbed
	};
	if (!e.grabbed) return {
		state: {
			grabbed: !0,
			dragActivated: !1,
			anchorX: t.x,
			lastX: t.x
		},
		grabStarted: !0,
		dragging: !0,
		horizontalDragDelta: 0,
		grabReleased: !1
	};
	let s = e.anchorX ?? t.x;
	if (!e.dragActivated) {
		let o = i(t.x - s, n);
		return o === 0 ? {
			state: e,
			grabStarted: !1,
			dragging: !0,
			horizontalDragDelta: 0,
			grabReleased: !1
		} : {
			state: {
				...e,
				dragActivated: !0,
				lastX: t.x
			},
			grabStarted: !1,
			dragging: !0,
			horizontalDragDelta: r(o, -a, a),
			grabReleased: !1
		};
	}
	let c = e.lastX ?? t.x;
	return {
		state: {
			...e,
			lastX: t.x
		},
		grabStarted: !1,
		dragging: !0,
		horizontalDragDelta: r(t.x - c, -a, a),
		grabReleased: !1
	};
}
function c(e, t, n, a) {
	return t ? e.neutralX === null ? {
		state: { neutralX: n },
		x: .5
	} : {
		state: e,
		x: r(.5 + i(n - e.neutralX, a))
	} : {
		state: { neutralX: null },
		x: .5
	};
}
var l = class {
	confirmationFrames;
	committed = !1;
	candidate = !1;
	frames = 0;
	constructor(e) {
		this.confirmationFrames = e;
	}
	update(e) {
		return e === this.committed ? (this.candidate = e, this.frames = 0, this.committed) : (e === this.candidate ? this.frames += 1 : (this.candidate = e, this.frames = 1), this.frames >= this.confirmationFrames && (this.committed = e, this.frames = 0), this.committed);
	}
	reset() {
		this.committed = !1, this.candidate = !1, this.frames = 0;
	}
}, u = [
	[
		5,
		6,
		7,
		8
	],
	[
		9,
		10,
		11,
		12
	],
	[
		13,
		14,
		15,
		16
	],
	[
		17,
		18,
		19,
		20
	]
], d = [
	0,
	5,
	9,
	13,
	17
], f = .28, p = .38, m = .68, h = .035;
function g(e, t, n) {
	return {
		x: e.x * t,
		y: e.y * n,
		z: (e.z ?? 0) * t
	};
}
function _(e, t) {
	return Math.hypot(e.x - t.x, e.y - t.y, e.z - t.z);
}
function v(e, t) {
	let [n, r, i, a] = t, o = _(e[n], e[a]), s = _(e[n], e[r]) + _(e[r], e[i]) + _(e[i], e[a]);
	return s > 0 ? o / s : 0;
}
function y(e, { videoWidth: t, videoHeight: n, wasPinching: i = !1, mirrorX: a = !0, pinchActivationThreshold: o = f, pinchReleaseThreshold: s = p }) {
	if (e.length < 21 || t <= 0 || n <= 0) return null;
	let c = e.map((e) => g(e, t, n)), l = .5 * (_(c[0], c[9]) + _(c[5], c[17]));
	if (l < h * t) return null;
	let y = u.map((e) => v(c, e)), b = y.filter((e) => e < m).length === 4, x = _(c[4], c[8]) / l, S = i ? s : o, C = !b && y[0] > .52 && x < S, w = d.reduce((t, n) => ({
		x: t.x + e[n].x / d.length,
		y: t.y + e[n].y / d.length
	}), {
		x: 0,
		y: 0
	});
	return {
		isPinching: C,
		pinchRatio: x,
		position: {
			x: r(a ? 1 - w.x : w.x),
			y: r(w.y)
		}
	};
}
//#endregion
//#region src/camera.ts
var b = 1, x = 8e3, S = class {
	video;
	constraints;
	onEnded;
	mediaDevices;
	stream = null;
	destroyed = !1;
	constructor(e, t, n, r = navigator.mediaDevices) {
		this.video = e, this.constraints = t, this.onEnded = n, this.mediaDevices = r;
	}
	async start(e) {
		if (this.destroyed) throw Error("Camera session has been destroyed.");
		if (!this.mediaDevices?.getUserMedia) throw Error("Webcam access is unavailable in this browser.");
		let t = await this.mediaDevices.getUserMedia({
			audio: !1,
			video: this.constraints
		});
		if (e?.aborted || this.destroyed) {
			t.getTracks().forEach((e) => e.stop());
			return;
		}
		this.stream = t, t.addEventListener("inactive", this.handleEnded), t.getVideoTracks().forEach((e) => e.addEventListener("ended", this.handleEnded)), this.video.srcObject = t, await this.waitForMetadata(e), await this.waitForPlayback(e);
	}
	stop() {
		let e = this.stream;
		this.stream = null, e && (e.removeEventListener("inactive", this.handleEnded), e.getVideoTracks().forEach((e) => e.removeEventListener("ended", this.handleEnded)), e.getTracks().forEach((e) => e.stop())), this.video.srcObject = null;
	}
	destroy() {
		this.destroyed || (this.destroyed = !0, this.stop());
	}
	handleEnded = () => this.onEnded();
	waitForMetadata(e) {
		return this.video.readyState >= b ? Promise.resolve() : new Promise((t, n) => {
			let r = globalThis.setTimeout(() => {
				s(), n(/* @__PURE__ */ Error("Video metadata timed out."));
			}, x), i = () => {
				s(), t();
			}, a = () => {
				s(), n(/* @__PURE__ */ Error("Video metadata could not load."));
			}, o = () => {
				s(), n(new DOMException("Camera startup was cancelled.", "AbortError"));
			}, s = () => {
				globalThis.clearTimeout(r), this.video.removeEventListener("loadedmetadata", i), this.video.removeEventListener("error", a), e?.removeEventListener("abort", o);
			};
			this.video.addEventListener("loadedmetadata", i, { once: !0 }), this.video.addEventListener("error", a, { once: !0 }), e?.addEventListener("abort", o, { once: !0 }), e?.aborted && o();
		});
	}
	waitForPlayback(e) {
		return new Promise((t, n) => {
			let r = !1, i = (e) => {
				r || (r = !0, s(), e());
			}, a = globalThis.setTimeout(() => {
				i(() => n(/* @__PURE__ */ Error("Video playback timed out.")));
			}, x), o = () => {
				i(() => n(new DOMException("Camera startup was cancelled.", "AbortError")));
			}, s = () => {
				globalThis.clearTimeout(a), e?.removeEventListener("abort", o);
			};
			if (e?.addEventListener("abort", o, { once: !0 }), e?.aborted) {
				o();
				return;
			}
			try {
				this.video.play().then(() => i(t), (e) => i(() => n(e)));
			} catch (e) {
				i(() => n(e));
			}
		});
	}
};
//#endregion
//#region src/face-analysis.ts
function C(e, t = !0) {
	let n = e[33], i = e[263], a = e[1];
	if (!n || !i || !a) return null;
	let o = (n.x + i.x) / 2, s = (n.y + i.y) / 2, c = Math.abs(i.x - n.x);
	if (c < .015) return null;
	let l = a.x - o, u = r(o + l * .65), d = r(l / c * 2, -1, 1);
	return {
		position: {
			x: t ? 1 - u : u,
			y: r((s + a.y) / 2)
		},
		headYaw: t ? -d : d
	};
}
//#endregion
//#region src/runtime.ts
var w = 2;
function T(e) {
	if (e instanceof DOMException) {
		if (e.name === "NotAllowedError") return "Camera permission was denied. Allow access, then try again.";
		if (e.name === "NotFoundError") return "No camera was found.";
		if (e.name === "NotReadableError") return "The camera is already in use by another application.";
		if (e.name === "SecurityError") return "Camera access requires localhost or HTTPS.";
	}
	return "The camera could not start.";
}
async function E(e) {
	let r = await t.forVisionTasks(e.wasmPath), i = {
		runningMode: "VIDEO",
		numHands: 1,
		minHandDetectionConfidence: .55,
		minHandPresenceConfidence: .55,
		minTrackingConfidence: .55
	};
	try {
		return await n.createFromOptions(r, {
			...i,
			baseOptions: {
				modelAssetPath: e.modelPath,
				delegate: "GPU"
			}
		});
	} catch {
		return n.createFromOptions(r, {
			...i,
			baseOptions: {
				modelAssetPath: e.modelPath,
				delegate: "CPU"
			}
		});
	}
}
async function D(n) {
	let r = await t.forVisionTasks(n.wasmPath), i = {
		runningMode: "VIDEO",
		numFaces: 1,
		minFaceDetectionConfidence: .55,
		minFacePresenceConfidence: .55,
		minTrackingConfidence: .55
	};
	try {
		return await e.createFromOptions(r, {
			...i,
			baseOptions: {
				modelAssetPath: n.modelPath,
				delegate: "GPU"
			}
		});
	} catch {
		return e.createFromOptions(r, {
			...i,
			baseOptions: {
				modelAssetPath: n.modelPath,
				delegate: "CPU"
			}
		});
	}
}
var O = class {
	context;
	abortController = new AbortController();
	camera;
	pinchStabilizer;
	xSmoother;
	ySmoother;
	landmarker = null;
	animationFrame = 0;
	lastVideoTime = -1;
	lastSeen = 0;
	rawPinching = !1;
	detected = !1;
	destroyed = !1;
	constructor(e) {
		this.context = e, this.camera = new S(e.video, e.cameraConstraints, this.handleCameraEnded), this.pinchStabilizer = new l(e.pinchConfirmationFrames), this.xSmoother = new a(.5, e.smoothingSeconds), this.ySmoother = new a(.5, e.smoothingSeconds);
	}
	async start() {
		this.context.onStatus({
			state: "requesting",
			message: "Waiting for camera permission…"
		});
		try {
			await this.camera.start(this.abortController.signal);
		} catch (e) {
			throw this.context.onStatus({
				state: "error",
				message: T(e),
				error: e
			}), this.destroy(), e;
		}
		if (!this.destroyed) {
			this.context.onStatus({
				state: "loading",
				message: "Loading hand tracking…"
			});
			try {
				this.landmarker = await E(this.context);
			} catch (e) {
				throw this.context.onStatus({
					state: "error",
					message: "Hand tracking assets could not load. Check the model and WASM paths.",
					error: e
				}), this.destroy(), e;
			}
			if (this.destroyed) {
				this.landmarker.close(), this.landmarker = null;
				return;
			}
			this.context.onStatus({
				state: "running",
				message: "Show one hand."
			}), this.animationFrame = requestAnimationFrame(this.readFrame);
		}
	}
	destroy() {
		this.destroyed || (this.destroyed = !0, this.abortController.abort(), cancelAnimationFrame(this.animationFrame), this.animationFrame = 0, this.camera.destroy(), this.landmarker?.close(), this.landmarker = null, this.detected && this.context.onHandSample({
			detected: !1,
			x: .5,
			y: .5,
			pinch: !1
		}), this.detected = !1);
	}
	readFrame = (e) => {
		if (!(this.destroyed || !this.landmarker)) {
			try {
				let t = this.context.video;
				if (t.readyState >= w && t.currentTime !== this.lastVideoTime) {
					this.lastVideoTime = t.currentTime;
					let n = this.landmarker.detectForVideo(t, e).landmarks[0], r = n ? y(n, {
						videoWidth: t.videoWidth,
						videoHeight: t.videoHeight,
						wasPinching: this.rawPinching,
						mirrorX: this.context.mirrorX,
						pinchActivationThreshold: this.context.pinchActivationThreshold,
						pinchReleaseThreshold: this.context.pinchReleaseThreshold
					}) : null;
					r && (this.detected || (this.xSmoother.reset(r.position.x), this.ySmoother.reset(r.position.y)), this.detected = !0, this.lastSeen = e, this.rawPinching = r.isPinching, this.context.onHandSample({
						detected: !0,
						x: this.xSmoother.next(r.position.x, e),
						y: this.ySmoother.next(r.position.y, e),
						pinch: this.pinchStabilizer.update(r.isPinching)
					}));
				}
				this.detected && e - this.lastSeen > this.context.lossDelayMs && this.markLost();
			} catch (e) {
				this.context.onError(e), this.destroy();
				return;
			}
			this.animationFrame = requestAnimationFrame(this.readFrame);
		}
	};
	markLost() {
		this.detected = !1, this.lastSeen = 0, this.rawPinching = !1, this.pinchStabilizer.reset(), this.context.onHandSample({
			detected: !1,
			x: .5,
			y: .5,
			pinch: !1
		}), this.context.onStatus({
			state: "running",
			message: "Hand lost — show one hand."
		});
	}
	handleCameraEnded = () => {
		if (this.destroyed) return;
		let e = /* @__PURE__ */ Error("Camera stream ended.");
		this.context.onStatus({
			state: "error",
			message: e.message,
			error: e
		}), this.context.onError(e), this.destroy();
	};
}, k = class {
	context;
	abortController = new AbortController();
	camera;
	xSmoother;
	ySmoother;
	yawSmoother;
	landmarker = null;
	animationFrame = 0;
	lastVideoTime = -1;
	lastSeen = 0;
	detected = !1;
	destroyed = !1;
	faceControl = { neutralX: null };
	neutralYaw = null;
	constructor(e) {
		this.context = e, this.camera = new S(e.video, e.cameraConstraints, this.handleCameraEnded), this.xSmoother = new a(.5, e.smoothingSeconds), this.ySmoother = new a(.5, e.smoothingSeconds), this.yawSmoother = new a(0, e.yawSmoothingSeconds);
	}
	async start() {
		this.context.onStatus({
			state: "requesting",
			message: "Waiting for camera permission…"
		});
		try {
			await this.camera.start(this.abortController.signal);
		} catch (e) {
			throw this.context.onStatus({
				state: "error",
				message: T(e),
				error: e
			}), this.destroy(), e;
		}
		if (!this.destroyed) {
			this.context.onStatus({
				state: "loading",
				message: "Loading face tracking…"
			});
			try {
				this.landmarker = await D(this.context);
			} catch (e) {
				throw this.context.onStatus({
					state: "error",
					message: "Face tracking assets could not load. Check the model and WASM paths.",
					error: e
				}), this.destroy(), e;
			}
			if (this.destroyed) {
				this.landmarker.close(), this.landmarker = null;
				return;
			}
			this.context.onStatus({
				state: "running",
				message: "Move or turn your head left and right."
			}), this.animationFrame = requestAnimationFrame(this.readFrame);
		}
	}
	calibrateNeutral() {
		this.destroyed || (this.faceControl = { neutralX: null }, this.neutralYaw = null, this.context.onStatus({
			state: "running",
			message: "Face neutral will calibrate on the next detected frame."
		}));
	}
	destroy() {
		this.destroyed || (this.destroyed = !0, this.abortController.abort(), cancelAnimationFrame(this.animationFrame), this.animationFrame = 0, this.camera.destroy(), this.landmarker?.close(), this.landmarker = null, this.detected && this.context.onFaceSample({
			detected: !1,
			x: .5,
			y: .5,
			headYaw: null
		}), this.detected = !1);
	}
	readFrame = (e) => {
		if (!(this.destroyed || !this.landmarker)) {
			try {
				let t = this.context.video;
				if (t.readyState >= w && t.currentTime !== this.lastVideoTime) {
					this.lastVideoTime = t.currentTime;
					let n = this.landmarker.detectForVideo(t, e).faceLandmarks[0], i = n ? C(n, this.context.mirrorX) : null;
					if (i) {
						this.faceControl.neutralX === null && (this.xSmoother.reset(i.position.x), this.ySmoother.reset(i.position.y), this.yawSmoother.reset(i.headYaw), this.neutralYaw = i.headYaw), this.detected = !0, this.lastSeen = e;
						let t = this.xSmoother.next(i.position.x, e), n = c(this.faceControl, !0, t, this.context.faceDeadZone);
						this.faceControl = n.state, this.context.onFaceSample({
							detected: !0,
							x: n.x,
							y: this.ySmoother.next(i.position.y, e),
							headYaw: r(this.yawSmoother.next(i.headYaw, e) - (this.neutralYaw ?? i.headYaw), -1, 1)
						});
					}
				}
				this.detected && e - this.lastSeen > this.context.lossDelayMs && this.markLost();
			} catch (e) {
				this.context.onError(e), this.destroy();
				return;
			}
			this.animationFrame = requestAnimationFrame(this.readFrame);
		}
	};
	markLost() {
		this.detected = !1, this.lastSeen = 0, this.faceControl = { neutralX: null }, this.neutralYaw = null, this.xSmoother.reset(.5), this.ySmoother.reset(.5), this.yawSmoother.reset(0), this.context.onFaceSample({
			detected: !1,
			x: .5,
			y: .5,
			headYaw: null
		}), this.context.onStatus({
			state: "running",
			message: "Face lost — return to view."
		});
	}
	handleCameraEnded = () => {
		if (this.destroyed) return;
		let e = /* @__PURE__ */ Error("Camera stream ended.");
		this.context.onStatus({
			state: "error",
			message: e.message,
			error: e
		}), this.context.onError(e), this.destroy();
	};
}, A = { create(e) {
	return e.mode === "hand" ? new O(e) : new k(e);
} }, j = {
	mode: "off",
	handDetected: !1,
	faceDetected: !1,
	x: .5,
	y: .5,
	headYaw: null,
	pinch: !1,
	grabStarted: !1,
	dragging: !1,
	horizontalDragDelta: 0,
	grabReleased: !1
};
//#endregion
//#region src/MotionControl.ts
function M(e, t) {
	return `${e.replace(/\/$/, "")}/${t}`;
}
function N(e) {
	return Math.max(0, e);
}
function P(e, t, n) {
	let i = n ? -1 : 1;
	return r(.5 + (e - .5) * t * i);
}
function F() {
	if (typeof document > "u") throw Error("Create MotionControl in a browser, or supply a video element.");
	let e = document.createElement("video");
	return e.className = "motion-control-video motion-control-video--internal", e.hidden = !0, e.setAttribute("aria-hidden", "true"), document.body.append(e), e;
}
function I(e) {
	let t = e.assetBaseUrl ?? "/motion-control", n = e.video ?? F(), r = e.mirrorX ?? !0, i = N(e.smoothingSeconds ?? .1), a = N(e.pinchActivationThreshold ?? .28), o = Math.max(a, e.pinchReleaseThreshold ?? .38);
	return n.muted = !0, n.autoplay = !0, n.playsInline = !0, n.dataset.motionControlMirror = String(r), {
		video: n,
		ownsVideo: !e.video,
		wasmPath: e.wasmPath ?? M(t, "wasm"),
		handModelPath: e.handModelPath ?? M(t, "models/hand_landmarker.task"),
		faceModelPath: e.faceModelPath ?? M(t, "models/face_landmarker.task"),
		mirrorX: r,
		cameraConstraints: e.cameraConstraints ?? {
			facingMode: "user",
			width: { ideal: 1280 },
			height: { ideal: 720 }
		},
		handSmoothingSeconds: N(e.handSmoothingSeconds ?? i),
		faceSmoothingSeconds: N(e.faceSmoothingSeconds ?? i),
		yawSmoothingSeconds: N(e.yawSmoothingSeconds ?? .14),
		handDeadZone: N(e.handDeadZone ?? .012),
		faceDeadZone: N(e.faceDeadZone ?? .026),
		handSensitivity: N(e.handSensitivity ?? 1),
		faceSensitivity: N(e.faceSensitivity ?? 1),
		invertHandX: e.invertHandX ?? !1,
		invertFaceX: e.invertFaceX ?? !1,
		handLossDelayMs: N(e.handLossDelayMs ?? 220),
		faceLossDelayMs: N(e.faceLossDelayMs ?? 220),
		pinchActivationThreshold: a,
		pinchReleaseThreshold: o,
		pinchConfirmationFrames: Math.max(1, Math.round(e.pinchConfirmationFrames ?? 3)),
		maxHorizontalDragDelta: N(e.maxHorizontalDragDelta ?? .2),
		runtimeFactory: e.runtimeFactory ?? A
	};
}
var L = class {
	options;
	updateListeners = /* @__PURE__ */ new Set();
	statusListeners = /* @__PURE__ */ new Set();
	output = { ...j };
	status = {
		mode: "off",
		state: "idle",
		message: "Camera control is off."
	};
	activeRuntime = null;
	handDrag = o();
	transition = 0;
	destroyed = !1;
	constructor(e = {}) {
		this.options = I(e), e.onUpdate && this.updateListeners.add(e.onUpdate), e.onStatus && this.statusListeners.add(e.onStatus);
	}
	startHandMode() {
		return this.startMode("hand");
	}
	startFaceMode() {
		return this.startMode("face");
	}
	stop() {
		if (this.destroyed) return;
		this.transition += 1;
		let e = this.handDrag.grabbed;
		this.disposeRuntime(), this.handDrag = o(), this.output = {
			...j,
			mode: "off",
			grabReleased: e
		}, this.emitUpdate(), this.emitStatus({
			state: "idle",
			message: "Camera control is off."
		});
	}
	destroy() {
		this.destroyed || (this.stop(), this.destroyed = !0, this.options.ownsVideo && this.options.video.remove(), this.emitStatus({
			state: "destroyed",
			message: "Motion control was destroyed."
		}), this.updateListeners.clear(), this.statusListeners.clear());
	}
	onUpdate(e) {
		this.updateListeners.add(e);
		try {
			e(this.getSnapshot());
		} catch (e) {
			console.error("MotionControl onUpdate callback failed.", e);
		}
		return () => this.updateListeners.delete(e);
	}
	onStatus(e) {
		this.statusListeners.add(e);
		try {
			e(this.getStatus());
		} catch (e) {
			console.error("MotionControl onStatus callback failed.", e);
		}
		return () => this.statusListeners.delete(e);
	}
	getSnapshot() {
		return { ...this.output };
	}
	getStatus() {
		return { ...this.status };
	}
	calibrateFaceNeutral() {
		return this.destroyed || this.output.mode !== "face" || !this.activeRuntime?.calibrateNeutral ? !1 : (this.activeRuntime.calibrateNeutral(), !0);
	}
	async startMode(e) {
		if (this.destroyed) throw Error("MotionControl has been destroyed.");
		if (this.output.mode === e && this.activeRuntime) return;
		let t = ++this.transition, n = this.handDrag.grabbed;
		this.disposeRuntime(), this.handDrag = o(), this.output = {
			...j,
			mode: e,
			grabReleased: n
		}, this.emitUpdate();
		let r = this.options.runtimeFactory.create({
			mode: e,
			video: this.options.video,
			wasmPath: this.options.wasmPath,
			modelPath: e === "hand" ? this.options.handModelPath : this.options.faceModelPath,
			mirrorX: this.options.mirrorX,
			cameraConstraints: this.options.cameraConstraints,
			smoothingSeconds: e === "hand" ? this.options.handSmoothingSeconds : this.options.faceSmoothingSeconds,
			yawSmoothingSeconds: this.options.yawSmoothingSeconds,
			faceDeadZone: this.options.faceDeadZone,
			lossDelayMs: e === "hand" ? this.options.handLossDelayMs : this.options.faceLossDelayMs,
			pinchActivationThreshold: this.options.pinchActivationThreshold,
			pinchReleaseThreshold: this.options.pinchReleaseThreshold,
			pinchConfirmationFrames: this.options.pinchConfirmationFrames,
			onHandSample: this.handleHandSample,
			onFaceSample: this.handleFaceSample,
			onStatus: (t) => this.handleRuntimeStatus(e, r, t),
			onError: (t) => this.handleRuntimeError(e, r, t)
		});
		this.activeRuntime = r;
		try {
			await r.start();
		} catch (e) {
			if (t === this.transition && this.activeRuntime === r) {
				let t = this.status;
				this.activeRuntime = null, r.destroy(), this.output = {
					...j,
					mode: "off"
				}, this.emitUpdate(), this.emitStatus({
					state: "error",
					message: t.state === "error" ? t.message : "Motion control could not start.",
					error: t.state === "error" ? t.error : e
				});
			} else r.destroy();
			return;
		}
		(t !== this.transition || this.activeRuntime !== r) && r.destroy();
	}
	handleHandSample = (e) => {
		if (this.output.mode !== "hand" || !this.activeRuntime) return;
		let t = e.detected ? P(e.x, this.options.handSensitivity, this.options.invertHandX) : .5, n = s(this.handDrag, {
			...e,
			x: t
		}, this.options.handDeadZone, this.options.maxHorizontalDragDelta);
		this.handDrag = n.state, this.output = {
			mode: "hand",
			handDetected: e.detected,
			faceDetected: !1,
			x: t,
			y: e.detected ? e.y : .5,
			headYaw: null,
			pinch: e.detected && e.pinch,
			grabStarted: n.grabStarted,
			dragging: n.dragging,
			horizontalDragDelta: n.horizontalDragDelta,
			grabReleased: n.grabReleased
		}, this.emitUpdate();
	};
	handleFaceSample = (e) => {
		if (this.output.mode !== "face" || !this.activeRuntime) return;
		let t = e.detected ? P(e.x, this.options.faceSensitivity, this.options.invertFaceX) : .5, n = e.detected && e.headYaw !== null ? r(e.headYaw * (this.options.invertFaceX ? -1 : 1), -1, 1) : null;
		this.output = {
			mode: "face",
			handDetected: !1,
			faceDetected: e.detected,
			x: t,
			y: e.detected ? e.y : .5,
			headYaw: n,
			pinch: !1,
			grabStarted: !1,
			dragging: !1,
			horizontalDragDelta: 0,
			grabReleased: !1
		}, this.emitUpdate();
	};
	handleRuntimeStatus(e, t, n) {
		this.activeRuntime !== t || this.output.mode !== e || this.emitStatus(n);
	}
	handleRuntimeError(e, t, n) {
		if (this.activeRuntime !== t || this.output.mode !== e) return;
		this.transition += 1, this.activeRuntime = null, t.destroy();
		let r = this.handDrag.grabbed;
		this.handDrag = o(), this.output = {
			...j,
			mode: "off",
			grabReleased: r
		}, this.emitUpdate(), this.emitStatus({
			state: "error",
			message: "Motion tracking stopped unexpectedly.",
			error: n
		});
	}
	disposeRuntime() {
		let e = this.activeRuntime;
		this.activeRuntime = null, e?.destroy();
	}
	emitUpdate() {
		let e = this.getSnapshot();
		for (let t of this.updateListeners) try {
			t(e);
		} catch (e) {
			console.error("MotionControl onUpdate callback failed.", e);
		}
	}
	emitStatus(e) {
		this.status = {
			...e,
			mode: this.output.mode
		};
		let t = this.getStatus();
		for (let e of this.statusListeners) try {
			e(t);
		} catch (e) {
			console.error("MotionControl onStatus callback failed.", e);
		}
	}
};
//#endregion
//#region src/adapters.ts
function R(e, t, n = {}) {
	let r = n.handSensitivity ?? 1, i = n.faceStart ?? 0, a = n.faceEnd ?? 1;
	return e.onUpdate((e) => {
		e.mode === "hand" && e.horizontalDragDelta !== 0 && t.moveBy(e.horizontalDragDelta * r), e.mode === "face" && e.faceDetected && t.setNormalizedPosition?.(i + (a - i) * q(e.x));
	});
}
function z(e, t, n = {}) {
	let r = n.handSensitivity ?? 1, i = n.faceStart ?? 0, a = n.faceEnd ?? 1;
	return e.onUpdate((e) => {
		let n = K(t.duration);
		n !== null && (e.mode === "hand" && e.horizontalDragDelta !== 0 && (t.currentTime = J(t.currentTime + e.horizontalDragDelta * n * r, 0, n)), e.mode === "face" && e.faceDetected && (t.currentTime = J((i + (a - i) * q(e.x)) * n, 0, n)));
	});
}
var B = {
	x: "--motion-x",
	y: "--motion-y",
	headYaw: "--motion-head-yaw",
	horizontalDragDelta: "--motion-drag-delta",
	detected: "--motion-detected",
	pinch: "--motion-pinch",
	dragging: "--motion-dragging",
	mode: "--motion-mode"
};
function V(e, t, n = {}) {
	let r = {
		...B,
		...n.variables
	};
	return e.onUpdate((e) => {
		let n = e.handDetected || e.faceDetected;
		t.style.setProperty(r.x, String(e.x)), t.style.setProperty(r.y, String(e.y)), t.style.setProperty(r.headYaw, String(e.headYaw ?? 0)), t.style.setProperty(r.horizontalDragDelta, String(e.horizontalDragDelta)), t.style.setProperty(r.detected, n ? "1" : "0"), t.style.setProperty(r.pinch, e.pinch ? "1" : "0"), t.style.setProperty(r.dragging, e.dragging ? "1" : "0"), t.style.setProperty(r.mode, e.mode);
	});
}
function H(e, t, n = {}) {
	return G(e, (e) => {
		t.rotation.y = e;
	}, {
		...n,
		neutralRotationY: n.neutralRotationY ?? t.rotation.y
	});
}
function U(e, t, n = {}) {
	return G(e, t, n);
}
function W(e, t) {
	return e.onUpdate(t);
}
function G(e, t, n) {
	let r = n.neutralRotationY ?? 0, i = n.faceYawRadians ?? Math.PI * .25, a = n.handDragRadians ?? Math.PI, o = r;
	return e.onUpdate((e) => {
		e.mode === "face" && e.faceDetected && e.headYaw !== null ? (o = r + e.headYaw * i, t(o, e)) : e.mode === "hand" && e.horizontalDragDelta !== 0 && (o += e.horizontalDragDelta * a, t(o, e));
	});
}
function K(e) {
	return Number.isFinite(e) && e > 0 ? e : null;
}
function q(e) {
	return J(e, 0, 1);
}
function J(e, t, n) {
	return Math.min(n, Math.max(t, e));
}
//#endregion
//#region src/ui.ts
function Y(e, t = document.body) {
	let n = document.createElement("div");
	n.className = "motion-control-panel", n.setAttribute("aria-label", "Camera motion control");
	let r = document.createElement("div");
	r.className = "motion-control-panel__modes", r.setAttribute("role", "group"), r.setAttribute("aria-label", "Camera control mode");
	let i = /* @__PURE__ */ new Map();
	for (let t of [
		"hand",
		"face",
		"off"
	]) {
		let n = document.createElement("button");
		n.type = "button", n.className = "motion-control-panel__button", n.dataset.motionControlMode = t, n.textContent = t[0].toUpperCase() + t.slice(1), n.addEventListener("click", () => {
			t === "hand" ? e.startHandMode().catch(() => void 0) : t === "face" ? e.startFaceMode().catch(() => void 0) : e.stop();
		}), i.set(t, n), r.append(n);
	}
	let a = document.createElement("span");
	a.className = "motion-control-panel__status", a.setAttribute("aria-live", "polite"), n.append(r, a), t.append(n);
	let o = e.onUpdate(({ mode: e }) => {
		for (let [t, n] of i) n.setAttribute("aria-pressed", String(t === e));
	}), s = e.onStatus((e) => {
		a.textContent = e.message;
	});
	return {
		element: n,
		destroy() {
			o(), s(), n.remove();
		}
	};
}
//#endregion
export { j as INITIAL_MOTION_CONTROL_UPDATE, L as MotionControl, C as analyzeFace, y as analyzeHand, R as connectCarousel, V as connectCssVariables, W as connectMotionCallback, U as connectThreeCallback, H as connectThreeObject, z as connectVideoScrubbing, o as idleHandDrag, Y as mountMotionControlPanel, c as updateFaceControl, s as updateHandInteraction };

//# sourceMappingURL=index.js.map