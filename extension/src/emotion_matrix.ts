/**
 * RDPS_KAAD — Emotion Matrix
 * Maps risk scores to robot states, animations, and color palettes.
 */
import type { EmotionEntry, RobotState } from "./types";

export const EMOTION_MATRIX: EmotionEntry[] = [
    {
        state: "IDLE",
        score_range: [0, 34],
        animation: "idle_bob",
        expression: "calm",
        move_speed_px: 260,
        physical_block: false,
        color_body: 0x39d2ff,
        color_head: 0x9ef9ff,
        color_limb: 0x1c6a94,
        color_eye: 0x00f5ff,
    },
    {
        state: "SCANNING",
        score_range: [35, 69],
        animation: "scan_spin",
        expression: "focused",
        move_speed_px: 380,
        physical_block: false,
        color_body: 0x74d85d,
        color_head: 0xbff79f,
        color_limb: 0x2e7a26,
        color_eye: 0xf5ff64,
    },
    {
        state: "CRISIS",
        score_range: [70, 100],
        animation: "crisis_pulse",
        expression: "alarm",
        move_speed_px: 540,
        physical_block: true,
        color_body: 0xff4c4c,
        color_head: 0xff8b8b,
        color_limb: 0x7d1f1f,
        color_eye: 0xfff2a8,
    },
] as const;

export function getEmotionByScore(score: number): EmotionEntry {
    return (
        EMOTION_MATRIX.find((e) => score >= e.score_range[0] && score <= e.score_range[1]) ??
        EMOTION_MATRIX[0]
    );
}

export function getEmotionByState(state: RobotState): EmotionEntry {
    return EMOTION_MATRIX.find((e) => e.state === state) ?? EMOTION_MATRIX[0];
}
