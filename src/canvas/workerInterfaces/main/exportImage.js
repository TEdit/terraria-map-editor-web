import WorkerMessaging from "../WorkerMessaging.js";

export default function() {
    return WorkerMessaging.sendMessage("EXPORT_IMAGE", {});
}
