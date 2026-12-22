"""Plaza entrances in the shared 1000 by 500 stage coordinates."""

from hashlib import blake2s


def plaza_arrival(*, x: int, y: int, spread_x: int, spread_y: int):
    width = 2 * spread_x + 1
    height = 2 * spread_y + 1

    # A stable spread gives returning users the same spot without piling up.
    async def on_join(_ctx, conn, _room) -> None:
        seed = int.from_bytes(blake2s(conn.user_id.encode(), digest_size=4).digest(), "big")
        conn.x = x - spread_x + seed % width
        conn.y = y - spread_y + (seed // width) % height

    return on_join
