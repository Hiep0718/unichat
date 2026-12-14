package com.unichat.core.communitychat.service;

import java.util.regex.Pattern;

/**
 * The opening words of a comment, as one line of plain text.
 *
 * <p>Comments are Markdown, and an assistant answer can run to pages. Where a
 * comment is only quoted, as in a notification, the reader needs its first
 * words without the syntax around them.
 */
final class CommentExcerpt {

    /** Longest excerpt, in characters as a reader counts them. */
    static final int MAX_LENGTH = 140;

    /** Enough raw text for a full excerpt; the rest of a long answer is never scanned. */
    private static final int SCANNED = 1_000;

    private static final Pattern LINK = Pattern.compile("!?\\[([^\\[\\]]*)]\\([^()\\s]*\\)");
    private static final Pattern FENCE = Pattern.compile("(?m)^\\s*```.*$");
    private static final Pattern LINE_MARKER = Pattern.compile("(?m)^\\s*(?:#{1,6}|>|[-*+]|\\d{1,3}\\.)\\s+");
    private static final Pattern EMPHASIS = Pattern.compile("\\*\\*|~~|`");
    private static final Pattern WHITESPACE = Pattern.compile("\\s+");

    private CommentExcerpt() {
    }

    /**
     * Shortens a comment to its opening words.
     *
     * @param body comment as it was written, or null
     * @return one line of plain text ending in "…" when cut, or null when
     *         there are no words to show
     */
    static String of(String body) {
        if (body == null) {
            return null;
        }
        String start = head(body, SCANNED);
        String text = LINK.matcher(start).replaceAll("$1");
        text = FENCE.matcher(text).replaceAll(" ");
        text = LINE_MARKER.matcher(text).replaceAll("");
        text = EMPHASIS.matcher(text).replaceAll("");
        text = WHITESPACE.matcher(text).replaceAll(" ").strip();
        if (text.isEmpty()) {
            return null;
        }
        boolean cut = start.length() < body.length() || text.codePointCount(0, text.length()) > MAX_LENGTH;
        return cut ? shorten(text) : text;
    }

    /** Cuts after a whole word, unless the words are too long for that. */
    private static String shorten(String text) {
        String head = head(text, MAX_LENGTH - 1);
        int lastSpace = head.lastIndexOf(' ');
        boolean midWord = head.length() < text.length() && text.charAt(head.length()) != ' ';
        if (midWord && lastSpace > head.length() / 2) {
            head = head.substring(0, lastSpace);
        }
        return head.stripTrailing() + "…";
    }

    /** The first characters of a text, never half of an emoji's pair. */
    private static String head(String text, int length) {
        if (text.codePointCount(0, text.length()) <= length) {
            return text;
        }
        return text.substring(0, text.offsetByCodePoints(0, length));
    }
}
