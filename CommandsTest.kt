package app.jarvis

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class CommandsTest {
    @Test fun readsOpenCommands() {
        assertEquals("youtube", Commands.appToOpen("Open YouTube please"))
        assertNull(Commands.appToOpen("what is the weather"))
    }
    @Test fun matchesOnlyWhenClear() {
        val apps = listOf("YouTube", "YouTube Music", "WhatsApp")
        assertEquals(0, Commands.match("you tube", apps))
        assertEquals(2, Commands.match("whats", apps))
        assertEquals(-1, Commands.match("tube", apps))
    }
}
