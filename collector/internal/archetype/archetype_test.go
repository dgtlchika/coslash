package archetype

import (
	"encoding/json"
	"math"
	"math/rand/v2"
	"reflect"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/centauri-ai/coslash/collector/internal/session"
)

func TestCommandClasses(t *testing.T) {
	for _, tc := range []struct {
		command, class string
		want           bool
	}{
		{"go test ./...", "testBuild", true}, {"cd collector && go build ./...", "testBuild", true}, {"pnpm run typecheck", "testBuild", true}, {"make release", "testBuild", true}, {"npx playwright test", "browser", true}, {"open https://example.com", "browser", true}, {"git -C repo push origin main", "push", true}, {"git commit -m 'test'", "commit", true}, {"gh pr create --title test", "pr", true}, {"git log --grep commit", "commit", false}, {"echo playwright", "browser", false}, {"echo 'go test'", "testBuild", false}, {"echo 'x; playwright test'", "browser", false}, {"npm install", "testBuild", false},
	} {
		t.Run(tc.command, func(t *testing.T) {
			got := Classify([]string{"pwd", tc.command})
			if (got.Count[tc.class] > 0) != tc.want {
				t.Fatalf("got %+v", got)
			}
			if tc.want && got.First[tc.class] != .75 {
				t.Fatal(got.First)
			}
		})
	}
}
func TestSkeletonRoundsAndLengths(t *testing.T) {
	prompt := "日本語 prompt"
	s := &session.Session{Agent: "claude", SessionDetails: session.SessionDetails{FirstPrompt: &prompt, Digest: []session.DigestEntry{
		{Turn: 0, Category: "todos", Time: 90}, {Turn: 1, Category: "first_prompt", Description: "cut", Time: 100}, {Turn: 1, Category: "plan", Description: "a plan", Time: 200},
		{Turn: 2, Category: "user", Description: "世界… [300 more chars truncated]", Time: 300}, {Turn: 2, Category: "recap", Description: "done", Time: 500},
		{Turn: 3, Category: "user", Description: "untimed reply", Time: 600}, {Turn: 3, Category: "recap", Description: "done"}, {Turn: 4, Category: "recap", Time: 900},
	}}}
	got := BuildSkeleton("local", s)
	if len(got.Rounds) != 3 || got.Rounds[0].Prompt != 10 || !got.Rounds[0].Plan || got.Rounds[0].Answer != 6 || got.Rounds[1].Prompt != 302 || got.Rounds[2].Timed {
		t.Fatalf("%+v", got.Rounds)
	}
	if strings.Contains(string(mustJSON(t, got)), "日本語") {
		t.Fatal("skeleton retained text")
	}
}
func mustJSON(t *testing.T, v any) []byte {
	t.Helper()
	b, e := json.Marshal(v)
	if e != nil {
		t.Fatal(e)
	}
	return b
}
func sample(id string, start int64, minutes float64, rounds int) Skeleton {
	s := Skeleton{ID: id, Source: "local", Agent: "claude", Start: start, End: start + int64(minutes*60000), Available: ForVendor("claude"), Commands: Classify(nil)}
	for i := 0; i < rounds; i++ {
		s.Rounds = append(s.Rounds, Round{Turn: i + 1, Start: start + int64(i)*60000, End: start + int64(i)*60000 + int64(minutes*60000/float64(rounds)), Timed: true})
	}
	return s
}
func TestSelectionOrderBoundariesAndFamilies(t *testing.T) {
	a := sample("a", 1000, 2, 2)
	fork := a
	fork.ID = "fork"
	fork.Rounds = append(slices.Clone(a.Rounds), Round{Turn: 3})
	auto := sample("auto", 2000, 1, 1)
	auto.Entrypoint = "sdk-cli"
	auto.Worker = true
	worker := sample("worker", 3000, 1, 1)
	worker.Worker = true
	tiny := sample("tiny", 4000, 1.999, 2)
	exact := sample("exact", 5000, 2, 2)
	untimed := sample("untimed", 6000, 0, 1)
	untimed.Rounds[0].Timed = false
	remoteCopy := a
	remoteCopy.Source = "remote"
	kept, c := Select([]Skeleton{a, fork, auto, worker, tiny, exact, untimed, remoteCopy}, 1, 999999, nil)
	if c.Automation != 1 || c.Workers != 1 || c.ForkCopies != 1 || c.TooSmall != 1 || len(kept) != 4 {
		t.Fatalf("%+v, %+v", c, kept)
	}
	mirror := sample("mirror", 7000, 4, 3)
	mirror.Mirror = true
	remote := mirror
	remote.Source = "ssh"
	_, c = Select([]Skeleton{mirror, remote}, 1, 999999, nil)
	if c.Mirrors != 1 {
		t.Fatal(c)
	}
	slices.Reverse(kept)
	again, _ := Select(kept, 1, 999999, nil)
	slices.Reverse(kept)
	if !reflect.DeepEqual(again, kept) {
		t.Fatal("selection depends on order")
	}
}
func TestDepthAgainstReference(t *testing.T) {
	rng := rand.New(rand.NewPCG(1, 2))
	for n := 1; n <= 100; n++ {
		windows := []window{}
		for i := 0; i < n; i++ {
			start := rng.Int64N(100)
			windows = append(windows, window{start, start + 1 + rng.Int64N(20), i % 10})
		}
		weighted, union := 0.0, 0.0
		for at := int64(0); at < 120; at++ {
			active := map[int]bool{}
			for _, w := range windows {
				if w.start <= at && w.end > at {
					active[w.session] = true
				}
			}
			if len(active) > 0 {
				union++
				weighted += float64(len(active))
			}
		}
		if got := Depth(windows); got == nil || math.Abs(*got-weighted/union) > 1e-10 {
			t.Fatalf("n=%d depth=%v expected=%v", n, got, weighted/union)
		}
	}
}
func TestMetricsMissingInputsAndQuantiles(t *testing.T) {
	for _, values := range [][]float64{{1}, {1, 2}, make([]float64, 100)} {
		q := spread(values)
		if q == nil || q[2] != *Quantile(values, .5) {
			t.Fatal(q)
		}
	}
	s := sample("a", 1, 3, 3)
	s.Available = Availability{}
	for i := range s.Rounds {
		s.Rounds[i].Timed = false
	}
	g := Profile([]Skeleton{s}, time.UTC)
	for _, key := range []string{"editedTested", "withSkill", "turnTime", "depth", "reposPerDay", "cost"} {
		if g.Metrics[key] != nil {
			t.Fatalf("%s should be unknown", key)
		}
	}
	if g.AMBTI.Axes[2].Score != nil || g.AMBTI.Axes[2].Letter != "?" {
		t.Fatal(g.AMBTI)
	}
}
func TestLeanMonotonicAndScoringNeeds(t *testing.T) {
	if Lean(0, 2, 6, 1) != 0 || Lean(2, 2, 6, 1) != .5 || Lean(7, 2, 6, 1) != 1 {
		t.Fatal("boundaries")
	}
	last := 0.0
	for i := 0; i <= 1000; i++ {
		v := Lean(float64(i)/100, 2, 6, 1)
		if v < last {
			t.Fatal("not monotonic")
		}
		last = v
	}
	m := Metrics{"depth": number(2), "reposPerDay": number(2), "withSub": number(.15), "compacted": number(.25), "decisions": number(4), "youShare": number(1)}
	g := Score(m)
	if !g.Axes[0].Borderline || g.Axes[0].Letter != "E" || g.Axes[3].Signals[0].Pull != nil {
		t.Fatal(g)
	}
}
func TestProfileReorderingAndTimeBoundaries(t *testing.T) {
	a := sample("a", 1000000, 3, 3)
	a.Repo = "repo"
	b := sample("b", 1060000, 3, 3)
	b.Agent = "codex"
	b.Repo = "repo"
	g := Profile([]Skeleton{a, b}, time.UTC)
	reverse := Profile([]Skeleton{b, a}, time.UTC)
	if !reflect.DeepEqual(g, reverse) {
		t.Fatal("profile depends on session order")
	}
	if *g.Metrics["parallel"] != 1 || *g.Metrics["sameRepo"] != 1 {
		t.Fatal(g.Metrics)
	}
	if _, ok := gap([]Round{{Timed: true, End: 1}, {Start: 1 + 120*60000}}, 0); !ok {
		t.Fatal("two hour gap excluded")
	}
	if _, ok := gap([]Round{{Timed: true, End: 1}, {Start: 2 + 120*60000}}, 0); ok {
		t.Fatal("parked gap included")
	}
}

func TestMirrorWithoutRemoteFullRecordStillExcluded(t *testing.T) {
	mirror := sample("mirror", 1000, 3, 3)
	mirror.Mirror = true
	kept, c := Select([]Skeleton{mirror}, 1, 999999, map[string]bool{"mirror": true})
	if len(kept) != 0 || c.Mirrors != 1 {
		t.Fatal(c)
	}
}
