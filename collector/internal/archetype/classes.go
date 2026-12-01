package archetype

import (
	"regexp"
	"strings"

	"github.com/centauri-ai/coslash/collector/internal/session"
)

var commandClasses = map[string]*regexp.Regexp{
	"testBuild": regexp.MustCompile(`^(?:\S*/)?(?:pytest|vitest|jest|tsc|eslint|ruff|mypy|golangci-lint|staticcheck)(?:\s|$)|^(?:go\s+(?:test|build|vet)|(?:npm|pnpm|yarn)\s+(?:run\s+)?(?:test|build|lint|typecheck)|make\s+(?:test|check|smoke|build|lint|release)|cargo\s+(?:test|build)|(?:npx\s+)?playwright\s+test)(?:\s|$)`),
	"browser":   regexp.MustCompile(`^(?:\S*/)?(?:(?:npx\s+)?(?:playwright|puppeteer)|agent-browser|browser-use|screencapture)(?:\s|$)|^(?:chrome|chromium)\s+.*--headless|^(?:open|xdg-open)\s+https?://`),
	"push":      regexp.MustCompile(`^git\s+(?:(?:-C|-c|--git-dir|--work-tree)\s+\S+\s+)*push(?:\s|$)`),
}

// Shell separators locate executable positions, so prose such as "echo playwright"
// does not count. Quoted separators are kept inside their original argument.
func commandParts(command string) []string {
	var parts []string
	start := 0
	quote := rune(0)
	escaped := false
	for i, c := range command {
		if escaped {
			escaped = false
			continue
		}
		if c == '\\' && quote != '\'' {
			escaped = true
			continue
		}
		if quote != 0 {
			if c == quote {
				quote = 0
			}
			continue
		}
		if c == '\'' || c == '"' {
			quote = c
			continue
		}
		if strings.ContainsRune(";&|\n", c) {
			parts = append(parts, strings.TrimSpace(command[start:i]))
			start = i + 1
		}
	}
	return append(parts, strings.TrimSpace(command[start:]))
}
func Classify(commands []string) Commands {
	out := Commands{N: len(commands), Count: map[string]int{}, First: map[string]float64{}}
	for i, command := range commands {
		hits := map[string]bool{}
		for _, part := range commandParts(command) {
			for class, pattern := range commandClasses {
				if pattern.MatchString(part) {
					hits[class] = true
				}
			}
		}
		if len(session.ParseCommitAttempts(command)) > 0 {
			hits["commit"] = true
		}
		if session.IsPullRequestCreate(command) {
			hits["pr"] = true
		}
		for class := range hits {
			out.Count[class]++
			if _, exists := out.First[class]; !exists {
				out.First[class] = (float64(i) + 0.5) / float64(len(commands))
			}
		}
	}
	return out
}
