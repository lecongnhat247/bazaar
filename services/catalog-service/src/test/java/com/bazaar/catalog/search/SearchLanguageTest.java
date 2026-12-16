package com.bazaar.catalog.search;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;

import org.junit.jupiter.api.Test;

class SearchLanguageTest {

    @Test
    void aSentenceKeepsThePriceCapAndTheMeaningGroups() {
        SearchLanguage.Reading reading = SearchLanguage.read(
                "Find me a black backpack under $50 suitable for traveling.");

        assertThat(reading.interpreted()).isTrue();
        assertThat(reading.maxPrice()).isEqualByComparingTo(new BigDecimal("50"));
        assertThat(reading.groups()).anySatisfy(group -> assertThat(group).contains("ink", "black"));
        assertThat(reading.groups()).anySatisfy(group -> assertThat(group).contains("tote", "bag"));
        assertThat(reading.groups()).anySatisfy(group -> assertThat(group).contains("travel", "tote"));
    }

    @Test
    void aProductNameStaysAnExactPhrase() {
        SearchLanguage.Reading reading = SearchLanguage.read("Desk lamp");

        assertThat(reading.interpreted()).isFalse();
        assertThat(reading.maxPrice()).isNull();
        assertThat(reading.groups()).isEmpty();
    }

    @Test
    void fiftyDollarsOrLessIsACap() {
        SearchLanguage.Reading reading = SearchLanguage.read("canvas bag $50 or less");

        assertThat(reading.maxPrice()).isEqualByComparingTo(new BigDecimal("50"));
        assertThat(reading.groups()).anySatisfy(group -> assertThat(group).contains("tote"));
    }
}
