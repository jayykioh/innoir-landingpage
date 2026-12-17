interface Window {
    /** Set by InvitationClient so scenes can request a sound. */
    triggerAudioCue?: (cue: "envelope_land" | "flap_open" | "ticket_pull" | "stamp") => void;
    webkitAudioContext?: typeof AudioContext;
}
