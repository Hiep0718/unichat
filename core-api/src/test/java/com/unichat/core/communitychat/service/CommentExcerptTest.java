package com.unichat.core.communitychat.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

class CommentExcerptTest {

    @Test
    void shouldKeepAShortCommentAsItWasWritten() {
        assertEquals("@AI cái này là sao", CommentExcerpt.of("@AI cái này là sao\n"));
        assertEquals("List<String> và snake_case, 2 * 3", CommentExcerpt.of("List<String> và snake_case, 2 * 3"));
    }

    @Test
    void shouldPutSeveralLinesOnOne() {
        assertEquals("Cảm ơn bạn Mình hiểu rồi", CommentExcerpt.of("Cảm ơn bạn\n\n  Mình hiểu rồi"));
    }

    @Test
    void shouldDropMarkdownAndKeepItsWords() {
        String body = """
                ## Trả lời
                > trích
                - **Index** là `B-Tree`, xem [tài liệu](https://example.test/a)
                1. bước
                ```sql
                SELECT 1
                ```
                """;

        assertEquals("Trả lời trích Index là B-Tree, xem tài liệu bước SELECT 1", CommentExcerpt.of(body));
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "  \n ", "![](https://example.test/a.png)", "```\n```"})
    void shouldSayNothingWhenThereAreNoWords(String body) {
        assertNull(CommentExcerpt.of(body));
    }

    @Test
    void shouldCutALongCommentAfterAWholeWord() {
        String excerpt = CommentExcerpt.of("chỉ mục ".repeat(40));

        assertTrue(excerpt.length() <= CommentExcerpt.MAX_LENGTH, excerpt);
        assertTrue(excerpt.endsWith(" chỉ…") || excerpt.endsWith(" mục…"), excerpt);
    }

    @Test
    void shouldKeepACommentOfExactlyTheLongestLengthWhole() {
        String longest = "a".repeat(CommentExcerpt.MAX_LENGTH);

        assertEquals(longest, CommentExcerpt.of(longest));
        assertEquals("a".repeat(CommentExcerpt.MAX_LENGTH - 1) + "…", CommentExcerpt.of(longest + "a"));
    }

    @Test
    void shouldNotSplitAnEmoji() {
        String excerpt = CommentExcerpt.of("😀".repeat(200));

        assertEquals("😀".repeat(CommentExcerpt.MAX_LENGTH - 1) + "…", excerpt);
    }

    @Test
    void shouldSayThatTextWasLeftOutEvenWhenTheStartIsMostlyMarkup() {
        String excerpt = CommentExcerpt.of("Mở đầu" + " ".repeat(2_000) + "phần còn lại");

        assertEquals("Mở đầu…", excerpt);
        assertFalse(excerpt.contains("còn lại"));
    }
}
