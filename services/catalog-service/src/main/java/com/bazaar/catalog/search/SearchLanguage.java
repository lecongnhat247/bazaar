package com.bazaar.catalog.search;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Reads a shopper sentence into a price cap and synonym groups.
 * This is a fixed lexicon for this catalog. It does not call a language model
 * and it does not look at image pixels.
 */
public final class SearchLanguage {

    private static final Pattern PRICE = Pattern.compile(
            "(?i)\\b(?:under|below|less than|cheaper than|up to|at most)\\s+\\$?\\s*(\\d{1,6}(?:\\.\\d{1,2})?)\\b");
    private static final Pattern PRICE_OR_LESS = Pattern.compile(
            "(?i)\\$\\s*(\\d{1,6}(?:\\.\\d{1,2})?)\\s+or less\\b");
    private static final Set<String> STOP = Set.of(
            "find", "me", "a", "an", "the", "for", "suitable", "under", "below", "less", "than",
            "with", "of", "and", "or", "to", "my", "some", "please", "show", "looking", "want",
            "need", "that", "is", "in", "on", "one", "dollars", "dollar", "usd", "cheap", "cheaper",
            "most", "up", "at");
    private static final Map<String, List<String>> MEANINGS = meanings();

    private SearchLanguage() {
    }

    public record Reading(BigDecimal maxPrice, List<List<String>> groups) {

        public boolean interpreted() {
            return maxPrice != null || !groups.isEmpty();
        }
    }

    public static Reading read(String text) {
        if (text == null || text.isBlank()) {
            return new Reading(null, List.of());
        }
        String sentence = text.trim().toLowerCase(Locale.ROOT);
        if (sentence.length() > 160) {
            sentence = sentence.substring(0, 160);
        }
        BigDecimal maxPrice = null;
        Matcher capped = PRICE.matcher(sentence);
        if (capped.find()) {
            maxPrice = new BigDecimal(capped.group(1));
            sentence = capped.replaceFirst(" ");
        } else {
            Matcher orLess = PRICE_OR_LESS.matcher(sentence);
            if (orLess.find()) {
                maxPrice = new BigDecimal(orLess.group(1));
                sentence = orLess.replaceFirst(" ");
            }
        }
        List<String> tokens = new ArrayList<>();
        for (String token : sentence.split("[^a-z0-9]+")) {
            if (token.length() < 3 || STOP.contains(token) || token.chars().allMatch(Character::isDigit)) {
                continue;
            }
            tokens.add(token);
        }
        boolean known = tokens.stream().anyMatch(MEANINGS::containsKey);
        if (maxPrice == null && !known) {
            return new Reading(null, List.of());
        }
        List<List<String>> groups = new ArrayList<>();
        for (String token : tokens) {
            List<String> meaning = MEANINGS.get(token);
            groups.add(meaning == null ? List.of(token) : meaning);
        }
        return new Reading(maxPrice, List.copyOf(groups));
    }

    private static Map<String, List<String>> meanings() {
        Map<String, List<String>> map = new LinkedHashMap<>();
        List<String> bag = List.of("backpack", "rucksack", "bag", "tote", "pouch");
        List<String> travel = List.of("travel", "traveling", "travelling", "trip", "bag", "tote");
        map.put("backpack", bag);
        map.put("rucksack", bag);
        map.put("bag", bag);
        map.put("tote", List.of("tote", "bag"));
        map.put("pouch", List.of("pouch", "bag"));
        map.put("travel", travel);
        map.put("traveling", travel);
        map.put("travelling", travel);
        map.put("trip", travel);
        map.put("black", List.of("black", "ink"));
        map.put("dark", List.of("dark", "ink"));
        map.put("white", List.of("white"));
        map.put("sand", List.of("sand", "beige"));
        map.put("beige", List.of("beige", "sand"));
        map.put("blue", List.of("blue", "indigo"));
        map.put("indigo", List.of("indigo", "blue"));
        map.put("red", List.of("red", "rust"));
        map.put("rust", List.of("rust", "red"));
        map.put("green", List.of("green", "sage"));
        map.put("sage", List.of("sage", "green"));
        map.put("brown", List.of("brown", "tan"));
        map.put("tan", List.of("tan", "brown"));
        return map;
    }
}
