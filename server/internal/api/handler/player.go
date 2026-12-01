package handler

import (
	"embed"
	"path"

	"github.com/gofiber/fiber/v2"
	"github.com/riza/kast/internal/api/respond"
	"github.com/riza/kast/internal/mount"
)

//go:embed player.html
var playerHTML []byte

//go:embed playerdist/*
var playerAssets embed.FS

const playerCSP = "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; " +
	"connect-src 'self'; media-src 'self' blob:; worker-src 'none'; " +
	"base-uri 'none'; form-action 'none'; frame-ancestors 'none'"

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
	c.Set("Content-Type", "text/html; charset=utf-8")
	c.Set("Cache-Control", "no-store")
	c.Set("Content-Security-Policy", playerCSP)
	return c.Send(playerHTML)
}

func (h *Player) ServeAsset(c *fiber.Ctx) error {
	name := c.Params("file")
	var contentType string
	switch path.Ext(name) {
	case ".js":
		contentType = "text/javascript; charset=utf-8"
	case ".css":
		contentType = "text/css; charset=utf-8"
	case ".woff":
		contentType = "font/woff"
	case ".woff2":
		contentType = "font/woff2"
	default:
		return c.SendStatus(fiber.StatusNotFound)
	}
	data, err := playerAssets.ReadFile("playerdist/" + name)
	if err != nil {
		return c.SendStatus(fiber.StatusNotFound)
	}
	c.Set("Content-Type", contentType)
	c.Set("Cache-Control", "no-cache")
	return c.Send(data)
}
