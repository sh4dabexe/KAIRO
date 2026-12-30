package app.kairo.horizon;
import org.junit.Test;
import static org.junit.Assert.*;

public class ReleaseCheckTest {
    @Test public void checksNumericStableVersions() {
        assertTrue(ReleaseCheck.newer("v1.10.0", "1.9.9"));
        assertTrue(ReleaseCheck.newer("v1.2", "1.1.0"));
        assertFalse(ReleaseCheck.newer("v1.1.0", "1.1.0"));
        assertFalse(ReleaseCheck.newer("v1.0", "1.1.0"));
        assertFalse(ReleaseCheck.newer("v2.0.0-beta", "1.1.0"));
    }
}
