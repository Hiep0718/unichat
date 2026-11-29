/**
 * Selects the best workspace to open when the user clicks global AI Chat or
 * uses the quick-ask bar on the workspaces overview.
 */

export interface ChatWorkspaceCandidate {
  readonly id: string;
  readonly cloudAllowed?: boolean | undefined;
  readonly documentCount?: number | undefined;
  readonly readyDocumentCount?: number | undefined;
}

function readyScore(group: ChatWorkspaceCandidate): number {
  return group.readyDocumentCount ?? group.documentCount ?? 0;
}

/**
 * Prefers {@code lastId} when it still has AI enabled (and has documents whenever
 * another AI-enabled group has documents); otherwise picks the AI-enabled group
 * with the largest ready document corpus.
 */
export function pickChatWorkspace(
  groups: readonly ChatWorkspaceCandidate[],
  lastId?: string | null,
): string | undefined {
  if (groups.length === 0) return undefined;
  const enabled = groups.filter((group) => group.cloudAllowed !== false);
  const anyHasDocs = enabled.some((group) => readyScore(group) > 0);

  if (lastId) {
    const last = enabled.find((group) => group.id === lastId);
    if (last && (!anyHasDocs || readyScore(last) > 0)) {
      return last.id;
    }
  }

  if (enabled.length > 0) {
    const best = [...enabled].sort((a, b) => readyScore(b) - readyScore(a))[0];
    return best?.id;
  }

  return groups[0]?.id;
}

