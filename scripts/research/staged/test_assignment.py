import itertools
import unittest
import numpy as np
from analyze import optimum

class AssignmentTest(unittest.TestCase):
    def test_matches_exhaustive_search(self):
        rng = np.random.default_rng(101)
        for _ in range(30):
            people = np.column_stack([rng.uniform(0, 100, (6, 3)), [0, 0, 0, 1, 1, 2]])
            exact = max(sum(people[i, r] for i, r in enumerate(order)) for order in set(itertools.permutations([0, 0, 0, 1, 1, 2])))
            answer, assignment = optimum(people)
            self.assertAlmostEqual(answer, exact)
            self.assertEqual(sorted(assignment), [0, 0, 0, 1, 1, 2])
    def test_opportunity_cost_changes_optimal_promotion(self):
        value, roles = optimum([[95, 90, 0, 1], [60, 80, 0, 0]])
        self.assertEqual(value, 175)
        self.assertEqual(roles, [0, 1])
    def test_identical_role_abilities_have_no_gap(self):
        x = np.array([[20, 20, 20, 0], [50, 50, 50, 1], [90, 90, 90, 2]])
        self.assertEqual(optimum(x)[0], 160)
    def test_empty_and_single_role(self):
        self.assertEqual(optimum([]), (0, []))
        self.assertEqual(optimum([[10, 100, 100, 0], [20, 100, 100, 0]])[0], 30)

if __name__ == '__main__': unittest.main()
