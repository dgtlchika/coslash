package archetype

import (
	"encoding/json"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
)

func TestSimulationProfiles(t *testing.T) {
	files, err := filepath.Glob("testdata/profiles/*.json")
	if err != nil {
		t.Fatal(err)
	}
	if len(files) < 73 {
		t.Fatalf("only %d profiles", len(files))
	}
	reached := map[string]bool{}
	for _, file := range files {
		t.Run(filepath.Base(file), func(t *testing.T) {
			data, err := os.ReadFile(file)
			if err != nil {
				t.Fatal(err)
			}
			var fixture struct {
				Groups map[string]Group `json:"groups"`
			}
			if err := json.Unmarshal(data, &fixture); err != nil {
				t.Fatal(err)
			}
			g := fixture.Groups["all"]
			if !reflect.DeepEqual(Score(g.Metrics), g.AMBTI) {
				t.Fatal("fixture score is stale; regenerate profiles")
			}
			if strings.HasPrefix(filepath.Base(file), "type-") {
				code := strings.TrimSuffix(strings.TrimPrefix(filepath.Base(file), "type-"), ".json")
				if g.AMBTI.Code != code {
					t.Fatalf("want %s got %s", code, g.AMBTI.Code)
				}
				reached[code] = true
			}
		})
	}
	if len(reached) != 16 {
		t.Fatal(reached)
	}
}
func BenchmarkProfile1000(b *testing.B) {
	sessions := make([]Skeleton, 1000)
	for i := range sessions {
		sessions[i] = sample("session", int64(i)*60000, 10, 6)
		sessions[i].Repo = "repo"
	}
	b.ResetTimer()
	for b.Loop() {
		Profile(sessions, nil)
	}
}
