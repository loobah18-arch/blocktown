"""Raw Manim render: the canonical docs morph scene, untuned."""
from manim import *


class MorphScene(Scene):
    def construct(self):
        circle = Circle(color=BLUE, fill_opacity=0.5)
        square = Square(color=RED, fill_opacity=0.5)
        self.play(Create(circle), run_time=1.5)
        self.play(Transform(circle, square), run_time=1.5)
        self.play(circle.animate.rotate(PI / 4), run_time=1)
        text = Text("Raw Manim", color=YELLOW)
        self.play(FadeIn(text), run_time=1)
        self.wait(0.5)
