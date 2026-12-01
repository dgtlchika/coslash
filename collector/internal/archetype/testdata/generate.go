// Run from collector: go run ./internal/archetype/testdata/generate.go
package main

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/centauri-ai/coslash/collector/internal/archetype"
)

func num(v float64) *float64 { return &v }

var specs = [][]struct {
	key           string
	min, mid, max float64
	reverse       bool
}{
	{{"depth", 1, 2, 6, false}, {"reposPerDay", 1, 2, 5, false}, {"withSub", 0, .15, 1, false}, {"compacted", 0, .25, 1, true}},
	{{"closed", 0, .5, 1, false}, {"withEdits", 0, .5, 1, false}, {"withPR", 0, .3, 1, false}},
	{{"editedTested", 0, .5, 1, false}, {"testRunsPerRound", 0, .5, 3, false}, {"browser", 0, .15, 1, false}},
	{{"youShare", 0, .5, 1, false}, {"turnTime", 0, 2, 10, true}, {"rounds", 0, 6, 20, false}, {"withAsk", 0, .2, 1, false}, {"withSkill", 0, .3, 1, false}},
}

func metrics(code string) archetype.Metrics {
	m := archetype.Metrics{"active": num(30), "wall": num(55), "replyGap": num(3), "toolsPerPrompt": num(17), "filesPerEditingSession": num(8), "cost": num(1.2), "costP75": num(2), "costPerActiveHour": num(2.4), "decisions": num(8), "keyDecisionsPerSession": num(4), "sameRepo": num(.25), "parallel": num(.5), "handoffs": num(2)}
	for axis, signals := range specs {
		for _, s := range signals {
			first := code[axis] == "ESTJ"[axis]
			if s.reverse {
				first = !first
			}
			value := (s.min + s.mid) / 2
			if first {
				value = (s.mid + s.max) / 2
			}
			m[s.key] = num(value)
		}
	}
	return m
}
func write(name string, m archetype.Metrics, mutate func(map[string]any)) {
	g := archetype.Profile(nil, time.UTC)
	g.Sessions = 12
	g.Metrics = m
	g.AMBTI = archetype.Score(m)
	n := 6
	if m["rounds"] != nil {
		n = max(1, int(*m["rounds"]))
	}
	for i := 0; i < n; i++ {
		g.Rounds = append(g.Rounds, archetype.RoundProfile{Prompt: num(120 + float64(i)*10), Answer: num(240), Work: num(3), Wait: num(2), WorkSpread: &archetype.Spread{1, 2, 3, 4, 5}, WaitSpread: &archetype.Spread{.5, 1, 2, 3, 4}, Ask: .5, Sub: .3, Comp: .2, You: .4, Agent: .3})
	}
	for _, class := range []string{"testBuild", "browser", "commit", "push", "pr"} {
		g.Milestones[class] = archetype.Milestone{Share: num(.7), At: num(.65)}
	}
	groups := map[string]archetype.Group{"all": g}
	response := map[string]any{"partial": false, "sources": []map[string]string{{"sourceId": "local", "label": "Local Mac", "state": "ok"}}, "window": map[string]int64{"since": 1794873600000, "until": 1796083200000}, "unstableBelow": 5, "coverage": map[string]any{"listed": 20, "outsideWindow": 1, "automation": 1, "workers": 2, "mirrors": 1, "noRecord": 0, "forkCopies": 2, "tooSmall": 1, "kept": 12, "smallRule": map[string]int{"maxRounds": 2, "maxActiveMin": 2}}, "groups": groups}
	if mutate != nil {
		mutate(response)
	}
	payload, err := json.Marshal(response)
	if err != nil {
		panic(err)
	}
	if err := os.WriteFile(filepath.Join("internal/archetype/testdata/profiles", name+".json"), append(payload, '\n'), 0644); err != nil {
		panic(err)
	}
}
func main() {
	for bits := 0; bits < 16; bits++ {
		code := ""
		for axis, pair := range []string{"EI", "SN", "TF", "JP"} {
			code += string(pair[(bits>>axis)&1])
		}
		write("type-"+code, metrics(code), nil)
	}
	for axis, pair := range []string{"EI", "SN", "TF", "JP"} {
		m := metrics("ESTJ")
		for _, s := range specs[axis] {
			m[s.key] = num(s.mid)
		}
		write("borderline-"+pair, m, nil)
		m = metrics("ESTJ")
		s := specs[axis][0]
		value := (s.min + s.mid) / 2
		if s.reverse {
			value = (s.mid + s.max) / 2
		}
		m[s.key] = num(value)
		write("conflicting-"+pair, m, nil)
	}
	for _, name := range []string{"decisions", "edits", "both"} {
		m := metrics("INTJ")
		if name != "edits" {
			m["decisions"] = num(4)
		}
		if name != "decisions" {
			m["editedTested"] = nil
			m["withEdits"] = num(0)
			m["filesPerEditingSession"] = nil
		}
		write("left-out-"+name, m, nil)
	}
	for _, extreme := range []string{"min", "max"} {
		m := metrics("ESTJ")
		for _, signals := range specs {
			for _, s := range signals {
				v := s.min
				if extreme == "max" {
					v = s.max
				}
				m[s.key] = num(v)
			}
		}
		write("extreme-"+extreme, m, nil)
	}
	for _, key := range []string{"withEdits", "editedTested", "browser", "closed", "withPR", "withSkill", "withAsk", "withSub", "compacted"} {
		for _, v := range []float64{.49, .51} {
			m := metrics("ESTJ")
			m["withEdits"] = num(.8)
			m[key] = num(v)
			write(fmt.Sprintf("share-%s-%d", key, int(v*100)), m, nil)
		}
	}
	for key, values := range map[string][]float64{"rounds": {1, 6, 20}, "toolsPerPrompt": {0, 17, 60}, "depth": {1, 1.9, 2, 5.4}, "reposPerDay": {1, 6}, "decisions": {0, 8}, "testRunsPerRound": {0, 3}} {
		for _, v := range values {
			m := metrics("ESTJ")
			m[key] = num(v)
			if key == "decisions" {
				m["keyDecisionsPerSession"] = num(v)
			}
			write(fmt.Sprintf("replay-%s-%g", key, v), m, nil)
		}
	}
	write("missing-positions", metrics("ESTJ"), func(r map[string]any) {
		groups := r["groups"].(map[string]archetype.Group)
		g := groups["all"]
		for k, v := range g.Milestones {
			v.At = nil
			g.Milestones[k] = v
		}
		groups["all"] = g
	})
	for _, state := range []string{"unstable", "single", "empty", "partial", "codex-only", "claude-only"} {
		write("coverage-"+state, metrics("INTJ"), func(r map[string]any) {
			groups := r["groups"].(map[string]archetype.Group)
			g := groups["all"]
			switch state {
			case "unstable":
				g.Sessions = 4
			case "single":
				g.Sessions = 1
			case "empty":
				g.Sessions = 0
				g.Rounds = []archetype.RoundProfile{}
			case "partial":
				r["partial"] = true
				r["sources"] = append(r["sources"].([]map[string]string), map[string]string{"sourceId": "ssh-1", "label": "SSH", "state": "connecting"})
			}
			groups["all"] = g
			if strings.HasSuffix(state, "-only") {
				groups[strings.TrimSuffix(state, "-only")] = g
			}
		})
	}
	for _, state := range []string{"no-skills", "untimed", "unknown-cost", "axis-unavailable"} {
		m := metrics("ESTJ")
		switch state {
		case "no-skills":
			m["withSkill"] = nil
		case "untimed":
			for _, key := range []string{"turnTime", "replyGap", "depth", "reposPerDay", "sameRepo", "handoffs", "active", "wall"} {
				m[key] = nil
			}
		case "unknown-cost":
			m["cost"] = nil
		case "axis-unavailable":
			for _, s := range specs[2] {
				m[s.key] = nil
			}
		}
		write("availability-"+state, m, func(r map[string]any) {
			groups := r["groups"].(map[string]archetype.Group)
			g := groups["all"]
			if state == "untimed" {
				for i := range g.Rounds {
					g.Rounds[i].Work = nil
					g.Rounds[i].Wait = nil
					g.Rounds[i].WorkSpread = nil
					g.Rounds[i].WaitSpread = nil
				}
				groups["all"] = g
			}
			groups["cursor"] = g
		})
	}
}
