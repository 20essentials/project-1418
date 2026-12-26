import * as THREE from "three";
import {
  CAMERA_WEAVE,
  EXT_STOPS_AFTER,
  EXT_STOPS_BEFORE,
  STOP_STEP,
  clamp,
  weaveX,
} from "./engine";

export interface CameraRail {
  curve: THREE.CatmullRomCurve3;
  firstStop: number;
  lastStop: number;
  pointAt: (rail: number, target?: THREE.Vector3) => THREE.Vector3;
}

export const curve = (count: number, weave = CAMERA_WEAVE): CameraRail => {
  const firstStop = -EXT_STOPS_BEFORE;
  const lastStop = Math.max(count - 1, 0) + EXT_STOPS_AFTER;
  const stops: THREE.Vector3[] = [];
  for (let index = firstStop; index <= lastStop; index++) {
    stops.push(
      new THREE.Vector3(weaveX(index, weave), 0, -(index * STOP_STEP)),
    );
  }
  const spline = new THREE.CatmullRomCurve3(stops, false, "centripetal");
  const span = lastStop - firstStop;
  const pointAt = (
    rail: number,
    target = new THREE.Vector3(),
  ): THREE.Vector3 => {
    const u = clamp((rail / STOP_STEP - firstStop) / span, 0, 1);
    return spline.getPoint(u, target);
  };
  return { curve: spline, firstStop, lastStop, pointAt };
};
