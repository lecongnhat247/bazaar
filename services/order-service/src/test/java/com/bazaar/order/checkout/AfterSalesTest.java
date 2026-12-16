package com.bazaar.order.checkout;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;

import org.junit.jupiter.api.Test;

class AfterSalesTest {

    @Test
    void aReturnShareUsesTheSavedLineAndNotAClientAmount() {
        assertThat(AfterSales.share(new BigDecimal("12.00"), new BigDecimal("1.80"), 1, 1))
                .isEqualByComparingTo("10.20");
        assertThat(AfterSales.share(new BigDecimal("20.00"), new BigDecimal("0.00"), 2, 1))
                .isEqualByComparingTo("10.00");
    }
}
