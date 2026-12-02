// The first launch (docs/redesign/console-ui, decisions 15 and 16; "Choice card and setup step"): two steps that read
// as one welcome, over the whole panel. Step 1, the layout: Console UI (preselected, Recommended) or Normal, applied as
// the cursor moves. Step 2, the lid: Pause (preselected) or Keep playing, the words of the dialog it replaces. No skip:
// B does nothing on step 1 and goes back to step 1 on step 2; A or a tap on a card chooses. Someone updating (the lid
// already answered) is asked the layout alone, once. A quit before an answer asks again at the next start: nothing is
// marked answered until it is chosen. Laid out by lay::setupStep() / lay::choiceCard(), touch on the same boxes.
#include "ui.h"
#include "ui_internal.h"
#include "ui_kit.h"
#include "theme.h"

namespace bp
{
	struct Ui::SetupBox : Ui::Overlay
	{
		enum Step { LAYOUT, LID };
		Step step = LAYOUT;
		bool both = false;	// the first launch: both steps (else the one asked: the layout after an update, or the lid)
		int cursor = 0;	// the choice: 0 the first card (Console UI, Pause), 1 the second
		int pressed = -1;	// lay::setupAt's piece under a finger

		SetupBox(Ui& u, const Player& p) : Overlay(u)
		{
			both = p.settings.lidAsk && !p.settings.layoutAsked;
			step = p.settings.layoutAsked ? LID : LAYOUT;
			cursor = 0;
			fprintf(stderr, "setup: first launch asks %s\n", both ? "the layout, then the lid" : step == LAYOUT ? "the layout (updated)" : "the lid");
		}
		const char* name() const override { return "setup"; }

		bool canGoBack() const { return step == LID && both; }

		// step 1's choice is applied as the cursor moves: the panel shows the layout it will be
		void preview(Player& p)
		{
			if (step != LAYOUT) return;
			bool console = cursor == 0;
			if (p.settings.consoleUi == console) return;
			Settings s = p.settings;
			s.consoleUi = console;
			p.setSettings(s);
		}

		void move(int to, Player& p)
		{
			cursor = to;
			preview(p);
		}

		void choose(int i, Player& p)
		{
			Settings s = p.settings;
			if (step == LAYOUT)
			{
				s.consoleUi = i == 0;
				s.layoutAsked = true;
				p.setSettings(s);
				fprintf(stderr, "setup: layout chosen, %s\n", s.consoleUi ? "Console UI" : "Normal");
				if (s.lidAsk)
				{
					step = LID;
					cursor = 0;	// Pause, preselected
					return;
				}
			}
			else
			{
				s.lidKeepPlaying = i == 1;
				s.lidAsk = false;
				p.setSettings(s);	// (saved: the line is in settings.conf from now on)
				fprintf(stderr, "setup: lid chosen, %s\n", i ? "Keep playing" : "Pause");
			}
			close();
			// the main menu in Console UI, Home in Normal (main applies the layout; Ui::layoutChanged lands)
			if (p.settings.consoleUi) ui.startMenu(p);
		}

		void back()
		{
			if (!canGoBack()) return;	// (no skip: step 1 has nowhere to go)
			step = LAYOUT;
			fprintf(stderr, "setup: back to the layout\n");
		}

		bool key(Button b, Player& p) override
		{
			switch (b)
			{
			case Button::Left: case Button::Up: move(0, p); break;
			case Button::Right: case Button::Down: move(1, p); break;
			case Button::A: choose(cursor, p); break;
			case Button::B: back(); break;
			default: break;	// START, SELECT, X, Y, the shoulders: nothing here
			}
			// the layout's choice (step 1): its cursor is the setting, so step 2's B lands on what was chosen
			if (step == LAYOUT) cursor = p.settings.consoleUi ? 0 : 1;
			return false;
		}

		bool pointer(const Pointer& pt, int x, int y, Player& p) override
		{
			lay::SetupStep l = lay::setupStep();
			if (pt.kind == Pointer::Down)
			{
				pressed = lay::setupAt(l, x, y, canGoBack());
				if (pressed >= 0) move(pressed, p);
				return false;
			}
			if (pt.kind != Pointer::Up) return false;
			int at = pressed;
			pressed = -1;
			if (at == -1 || lay::setupAt(l, x, y, canGoBack()) != at) return false;
			if (at == lay::SETUP_AT_BACK) back();
			else choose(at, p);
			return false;
		}

		// the two layouts, drawn small in the theme: Console UI a header, a wide row and the 4 x 2 tiles; Normal the
		// rail at the left and a page of rows
		void drawLayout(Rect r, bool console, bool lit)
		{
			ui.fillRound(r, BG, 8);
			SDL_Color mark = lit ? ACCENT : DIM, piece = SURFACE;
			if (console)
			{
				ui.fillRound({r.x + 8, r.y + 8, 40, 8}, mark, 2);
				ui.fillRound({r.x + 8, r.y + 22, r.w - 16, 26}, piece, 4);
				int top = r.y + 54, gap = 5, w = (r.w - 16 - 3 * gap) / 4, h = (r.y + r.h - 8 - top - gap) / 2;
				for (int i = 0; i < 8; i++)
				{
					Rect t{r.x + 8 + (i % 4) * (w + gap), top + (i / 4) * (h + gap), w, h};
					ui.fillRound(t, i == 0 ? mark : piece, 4);
				}
				return;
			}
			int railW = 30;
			ui.fill({r.x, r.y, railW, r.h}, RAIL);
			for (int i = 0; i < 6; i++) ui.fillRound({r.x + 6, r.y + 8 + i * 20, railW - 12, 14}, i == 0 ? mark : piece, 3);
			ui.fillRound({r.x + railW + 8, r.y + 8, 50, 8}, DIM, 2);
			for (int i = 0; i < 5; i++) ui.fillRound({r.x + railW + 8, r.y + 24 + i * 21, r.w - railW - 16, 16}, piece, 3);
		}

		void drawCard(const lay::ChoiceCard& l, int i)
		{
			Kit& k = *ui.kit;
			bool on = cursor == i;
			bool held = pressed == i;
			SDL_Color fill = held ? PRESSED : on ? BUTTON : SURFACE;
			k.flat(l.box, fill, theme::R_TILE, on ? ACCENT : Kit::edgeOf(SURFACE));
			if (on) k.ring(l.box, theme::R_TILE, ACCENT);
			struct Choice { const char* name; const char* pill; std::vector<std::string> text; const Glyph* glyph; };
			Choice c = step == LAYOUT
				? (i == 0 ? Choice{"Console UI", "Recommended", {"A main menu of big tiles; every page", "uses the whole screen. START opens", "the menu from anywhere."}, nullptr}
						  : Choice{"Normal", nullptr, {"The sections in a rail at the left.", "START opens Settings."}, nullptr})
				: (i == 0 ? Choice{"Pause", nullptr, {"Playback pauses and the handheld", "sleeps, as usual."}, &G_PAUSE}
						  : Choice{"Keep playing", nullptr, {"The sound goes on with the lid shut.", "Then the power key pauses and", "plays, and holding a volume key skips."}, &G_PLAY});
			if (step == LAYOUT) drawLayout(l.pic, i == 0, on);
			else
			{
				Rect t{l.pic.x + (l.pic.w - 72) / 2, l.pic.y + (l.pic.h - 72) / 2, 72, 72};
				ui.fillRound(t, on ? ACCENT : TRACK, theme::kitRadius(R_BUTTON));
				ui.drawGlyphMid(*c.glyph, t.x + t.w / 2, t.y + t.h / 2, on ? ON_ACCENT : TEXT, 4);
			}
			// the radio, the name (and the pill) centred as one line
			int nameW = k.textW(c.name, F_P20), pillW = c.pill ? k.pillW(c.pill) + 8 : 0;
			int lineW = 14 + 8 + nameW + pillW, x = l.box.x + (l.box.w - lineW) / 2, cy = l.name.y + l.name.h / 2;
			ui.fillRound({x, cy - 7, 14, 14}, on ? ACCENT : DIM, 7);
			ui.fillRound({x + 2, cy - 5, 10, 10}, fill, 5);
			if (on) ui.fillRound({x + 4, cy - 3, 6, 6}, ACCENT, 3);
			ui.drawTextMid(c.name, F_P20, on ? ACCENT : TEXT, x + 22, cy);
			if (c.pill) k.pill(x + 22 + nameW + pillW, cy, c.pill, Kit::Pill::Fact);
			for (size_t n = 0; n < c.text.size(); n++)
				ui.drawTextMid(c.text[n], F_I12, DIM, l.text.x + l.text.w / 2, l.text.y + 8 + (int)n * 17, l.text.w, 2);
		}

		void draw(const Player&) override
		{
			Kit& k = *ui.kit;
			lay::SetupStep l = lay::setupStep();
			ui.fill({0, 0, lay::PANEL_W, lay::PANEL_H}, BG);
			int cy = l.header.y + l.header.h / 2;
			if (canGoBack()) k.iconKey(l.back, G_BACK, pressed == lay::SETUP_AT_BACK, 3, true);
			else k.brandMark(l.brand.x, l.brand.y, l.brand.w);
			ui.drawTextMid(both || step == LID ? "Welcome to Banana Player" : "New: Console UI", F_P20, TEXT, l.title.x, cy, l.title.w);
			if (both)
			{
				// the step's dots (the current one long, in the accent) and "1 of 2"
				std::string of = step == LAYOUT ? "1 of 2" : "2 of 2";
				int right = l.dots.x + l.dots.w, tw = k.textW(of, F_I12);
				ui.drawTextMid(of, F_I12, DIM, right - tw, cy);
				int x = right - tw - 12 - (22 + 6 + 8);
				for (int i = 0; i < 2; i++)
				{
					bool cur = (i == 0) == (step == LAYOUT);
					int w = cur ? 22 : 8;
					ui.fillRound({x, cy - 4, w, 8}, cur ? ACCENT : TRACK, 4);
					x += w + 6;
				}
			}
			ui.fill({0, l.header.h - 1, lay::PANEL_W, 1}, RULE);
			bool layout = step == LAYOUT;
			ui.drawTextMid(layout ? "How should the app look?" : "When you close the lid", F_P20, TEXT, l.question.x, l.question.y + l.question.h / 2, l.question.w);
			ui.drawTextMid(layout ? "Both show the same things; change it any time in Settings \xE2\x80\xBA Power & screens."
				: "What a song or a video does then.", F_I12, DIM, l.line.x, l.line.y + l.line.h / 2, l.line.w);
			for (int i = 0; i < 2; i++) drawCard(lay::choiceCard(l.card[i]), i);
			std::string foot = layout ? (both ? "Next: what closing the lid does." : "Then the app opens as you chose.")
				: "Change it any time in Settings \xE2\x80\xBA Power & screens.";
			ui.drawTextMid(foot, F_I12, DIM, l.foot.x + l.foot.w / 2, l.foot.y + l.foot.h / 2, l.foot.w, 2);
			std::vector<Hint> hints = {{"A", "Choose"}};
			if (canGoBack()) hints.push_back({"B", "Back"});
			hints.push_back({"LEFT/RIGHT", "Change"});
			k.hints(l.hints, hints);
		}

		std::string signature(const Player&) const override
		{
			return std::to_string((int)step) + "." + std::to_string(cursor) + "." + std::to_string(pressed);
		}
	};

	void Ui::askSetup(const Player& p)
	{
		pushOverlay(std::make_unique<SetupBox>(*this, p));
	}
}
