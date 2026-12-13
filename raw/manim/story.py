"""Roblox-style mini story in Manim: geometric block characters, a falling
tile, the empty-chest twist. Voice wavs (raw/manim/voice/lineN.wav, made by
the workflow with edge-tts) drive the timing; captions are the lines in Anton.
"""
import os
import wave

from manim import *

config.pixel_width = 1080
config.pixel_height = 1920
config.frame_rate = 30

HERE = os.path.dirname(os.path.abspath(__file__))
LINES = [ln.strip() for ln in open(os.path.join(HERE, "lines.txt")) if ln.strip()]


def wav_dur(path):
    with wave.open(path) as w:
        return w.getnframes() / float(w.getframerate())


def block_person(body_color, hat):
    body = RoundedRectangle(width=1.1, height=1.4, corner_radius=0.12, color=body_color, fill_opacity=1)
    head = Square(side_length=0.85, color="#f0b98a", fill_opacity=1).next_to(body, UP, buff=0.08)
    parts = [body, head]
    if hat == "tophat":
        brim = Rectangle(width=1.25, height=0.1, color="#1f1a17", fill_opacity=1).next_to(head, UP, buff=0.02)
        crown = Rectangle(width=0.75, height=0.65, color="#1f1a17", fill_opacity=1).next_to(brim, UP, buff=0.02)
        band = Rectangle(width=0.77, height=0.14, color="#c9a227", fill_opacity=1).next_to(brim, UP, buff=0.06)
        parts += [brim, crown, band]
    elif hat == "cap":
        cap = Rectangle(width=0.9, height=0.22, color="#2f4a6b", fill_opacity=1).next_to(head, UP, buff=0.02)
        brim = Rectangle(width=0.7, height=0.08, color="#2f4a6b", fill_opacity=1).next_to(cap, DOWN, buff=0.16).shift(RIGHT * 0.35)
        parts += [cap, brim]
    return VGroup(*parts)


class RobloxStory(Scene):
    def construct(self):
        self.camera.background_color = "#87b5e5"
        ys = [1.2, 0.9, 0.6, 0.3]
        keeper = block_person("#2a2a33", "tophat").scale(2.6).shift(LEFT * 1.15 + DOWN * 0.85)
        hero = block_person("#2f4a6b", "cap").scale(2.6).shift(RIGHT * 1.15 + DOWN * 0.85)
        tile = Rectangle(width=0.7, height=0.18, color="#b5563f", fill_opacity=1)
        tile.move_to(UP * 3.4 + RIGHT * 0.4)
        chest = VGroup(
            RoundedRectangle(width=1.5, height=0.9, corner_radius=0.08, color="#f2b632", fill_opacity=1),
            Rectangle(width=1.55, height=0.22, color="#ffd25e", fill_opacity=1).shift(UP * 0.5),
         ).move_to(DOWN * 2.45)
        ground = Rectangle(width=4.8, height=0.3, color="#79b457", fill_opacity=1).to_edge(DOWN, buff=0.9)

        def line_at(i):
            import textwrap as _tw
            wrapped = "\n".join(_tw.wrap(LINES[i], 24))
            cap = Text(wrapped, font="Anton", color=WHITE, weight=BOLD, line_spacing=1.1).scale_to_fit_width(4.3)
            cap.to_edge(DOWN, buff=0.55)
            wav = os.path.join(HERE, "voice", f"line{i}.wav")
            return cap, wav_dur(wav) if os.path.exists(wav) else 2.5

        # 1: the rule — keeper introduced
        cap, dur = line_at(0)
        self.add_sound(os.path.join(HERE, "voice", "line0.wav"))
        self.play(FadeIn(ground), FadeIn(keeper, shift=UP * 0.3), FadeIn(cap, shift=UP * 0.2), run_time=dur)

        # 2: the tile falls, keeper points
        cap2, dur = line_at(1)
        self.add_sound(os.path.join(HERE, "voice", "line1.wav"))
        self.play(tile.animate.move_to(DOWN * 2.8 + RIGHT * 0.4).rotate(PI * 0.8),
                  keeper.animate.shift(UP * 0.15), FadeTransform(cap, cap2), run_time=dur)

        # 3: hero puts the empty chest down
        cap3, dur = line_at(2)
        self.add_sound(os.path.join(HERE, "voice", "line2.wav"))
        self.play(FadeIn(hero, shift=UP * 0.3), FadeIn(chest, shift=DOWN * 0.3), FadeTransform(cap, cap3), run_time=dur)

        # 4: the twist — chest slides to the keeper, grey confetti squares pop
        cap4, dur = line_at(3)
        self.add_sound(os.path.join(HERE, "voice", "line3.wav"))
        dots = VGroup(*[Square(side_length=0.14, color=[RED, YELLOW, GREEN, BLUE][i % 4], fill_opacity=1)
                        .move_to(chest.get_center() + UP * 1.2) for i in range(14)])
        self.play(chest.animate.move_to(keeper.get_center() + DOWN * 1.7),
                  LaggedStart(*[d.animate.shift(UP * (0.5 + (i % 5) * 0.18) + RIGHT * ((i % 7) - 3) * 0.25).set_opacity(0) for i, d in enumerate(dots)], lag_ratio=0.05),
                  FadeTransform(cap, cap4), run_time=dur)
        self.wait(0.6)
