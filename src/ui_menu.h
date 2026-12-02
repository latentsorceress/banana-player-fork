// Console UI's main menu (docs/redesign/console-ui: "The main menu is the root"): Page::Menu, an area of Ui
// (docs/notes/ui-areas.md). The header (the brand, the status, More), one wide top row (Now playing while something
// plays, else Continue, else "Nothing played yet"), and a 4 x 2 grid of the eight places, each with a live summary.
// The focus is an accent fill here, and only here. Laid out by lay::mainMenu() (kitlayout.h); drawing and touch ask
// the same boxes. START opens it from anywhere (what plays goes on) and START or B goes back to where it was pressed;
// B at a place's top opens it on that place's tile. Normal never shows it.
#pragma once
#include "ui.h"
#include "ui_shell.h"

namespace bp
{
	struct Ui::MainMenu : Ui::Area
	{
		explicit MainMenu(Ui& u) : Area(u) {}

		// the tiles, in the spec's order (also the order L2 / R2 step the places in Console UI)
		static const std::vector<Shell::Section>& order();
		static int tileOf(Shell::Section s);	// the tile of a place (-1: none)

		// ---- the area ----
		bool has(Page pg) const override { return pg == Page::Menu; }
		bool key(Button b, Player& p) override;
		bool pointer(const Pointer& pt, int x, int y, Player& p) override;
		void tick(Player& p) override;
		void draw(const Player& p) override;
		std::string signature(const Player& p) const override;

		// ---- for the rest of Ui ----
		// the menu, the focus on `tile` (lay::MENU_AT_TOP: the top row). fromStart: START opened it, so START or B goes
		// back to the page it was pressed on; otherwise (B at a place's top, the app's start) B asks to quit
		void open(Player& p, int tile, bool fromStart);
		bool canGoBack() const { return back.set; }
		void goBack(Player& p);	// START or B: where START was pressed
		void openTile(int tile, Player& p);	// A or a tap on a tile: its place
		void topPane(PaneSpec& out, const Player& p) const;	// the top panel while nothing plays

	private:
		int focus = lay::MENU_AT_TOP;
		int col = 0;	// the column Down from the top row lands in
		int pressed = -1;	// lay::mainMenuAt's piece under a finger (-1 none)
		bool pressedMark = false;	// the finger is on the top row's picture (its play / pause mark)
		struct Back
		{
			bool set = false;
			Page page = Page::Browse;
			int cursor = 0, scroll = 0;
		} back;
		// the tiles' summaries, read again at most once a second (a count in them is in signature())
		std::vector<std::string> notes;
		Uint32 notesAt = 0;
		void readNotes(const Player& p);
		void activateTop(Player& p);
		void openMoreSheet(Player& p);	// X or the header's More: Quick settings, Web dashboard, Back to Normal, Quit
		std::vector<Hint> hints(const Player& p) const;
		void drawTop(const lay::Box& box, const Player& p);
	};
}
