package com.bazaar.payment.pay;

/**
 * Decides what a gateway callback may do. A seen event is a replay. A payment that already
 * reached the same status is not charged again. A different terminal status is ignored.
 */
public final class GatewayWebhook {

    public enum Decision {
        APPLY, REPLAY, ALREADY, IGNORE
    }

    private GatewayWebhook() {
    }

    public static Decision decide(String currentStatus, String incomingStatus, boolean seen) {
        if (seen) {
            return Decision.REPLAY;
        }
        if (currentStatus != null && currentStatus.equals(incomingStatus)) {
            return Decision.ALREADY;
        }
        if ("PENDING".equals(currentStatus) && ("SUCCEEDED".equals(incomingStatus) || "FAILED".equals(incomingStatus))) {
            return Decision.APPLY;
        }
        return Decision.IGNORE;
    }
}
