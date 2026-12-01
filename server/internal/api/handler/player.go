package handler

import (
	"crypto/rand"
	_ "embed"
	"strings"

	"github.com/gofiber/fiber/v2"
	"github.com/riza/kast/internal/api/respond"
	"github.com/riza/kast/internal/mount"
)

//go:embed player.html
var playerHTML string

// Player serves the public web player page for a given mount.
type Player struct {
	Manager *mount.Manager
}

// ServeHTTP handles GET /player/:mount — serves the standalone HTML player.
func (h *Player) ServeHTTP(c *fiber.Ctx) error {
	mountName := "/" + c.Params("mount")
	if _, err := h.Manager.Get(mountName); err != nil {
		return respond.Error(c, fiber.StatusNotFound, "mount not found")
	}
	nonce := rand.Text()
	c.Set("Content-Type", "text/html; charset=utf-8")
	c.Set("Cache-Control", "no-store")
	c.Set("Content-Security-Policy", "default-src 'none'; script-src 'nonce-"+nonce+"'; "+
		"style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; "+
		"connect-src 'self'; media-src 'self' blob:; worker-src blob:; "+
		"base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
	return c.SendString(strings.ReplaceAll(playerHTML, "{{PLAYER_NONCE}}", nonce))
}
