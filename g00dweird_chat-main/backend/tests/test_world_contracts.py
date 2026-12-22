import asyncio
from pathlib import Path
from types import SimpleNamespace

import pytest

from worlds.behaviors import behavior_for
from worlds.registry import load_worlds
from ws.handlers import HANDLERS


def test_world_manifest_schema_and_uniqueness():
    rooms = load_worlds(Path(__file__).resolve().parents[1] / "worlds" / "manifests.json")
    assert rooms
    ids = [r.id for r in rooms]
    assert len(ids) == len(set(ids))
    for room in rooms:
        assert room.theme
        assert room.bg_url.startswith("/worlds/")


@pytest.mark.parametrize("room_id, min_x, max_x, min_y, max_y", [
    ("halloween", 456, 544, 304, 336),
    ("christmas", 440, 560, 295, 325),
])
def test_arrivals_land_on_the_open_plaza(room_id, min_x, max_x, min_y, max_y):
    rooms = load_worlds(Path(__file__).resolve().parents[1] / "worlds" / "manifests.json")
    room = next(room for room in rooms if room.id == room_id)
    on_join = behavior_for(room.id).on_join
    assert on_join is not None

    positions = set()
    for index in range(100):
        conn = SimpleNamespace(user_id=f"{room_id}-guest-{index}", x=50, y=200)
        asyncio.run(on_join(None, conn, room))
        assert min_x <= conn.x <= max_x
        assert min_y <= conn.y <= max_y
        position = (conn.x, conn.y)
        positions.add(position)
        asyncio.run(on_join(None, conn, room))
        assert (conn.x, conn.y) == position
    assert len(positions) > 90


def test_ws_handler_contract_core_events_present():
    required = {
        "chat", "move", "stance", "jukebox_enqueue", "youtube_enqueue",
        "tag_spray", "attack", "ping",
    }
    assert required.issubset(set(HANDLERS.keys()))
