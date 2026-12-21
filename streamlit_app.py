"""Streamlit Community Cloud entry point for Valrose Kart."""

import streamlit as st

from streamlit_embed import game_html

st.set_page_config(
    page_title="Valrose Kart — Campus Grand Prix",
    page_icon="🏁",
    layout="wide",
    initial_sidebar_state="collapsed",
)
st.html("<style>.stMainBlockContainer {padding: 4rem 0.5rem 1rem;}</style>")
# Browser-side rendering keeps steering and animations independent of Python reruns.
# Only trusted project files are embedded; no external/user HTML is accepted.
st.iframe(game_html(), height=820, tab_index=0)
st.caption(
    "Arrow keys / WASD to drive · Space to brake · R to recover · Esc to pause. "
    "Camera switches between chase and overhead views. "
    "On phones, use the on-screen controls. Leaderboards are saved per browser."
)
