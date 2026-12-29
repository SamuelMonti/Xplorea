import com.android.apksig.*;
import java.io.*;
import java.nio.file.*;
import java.security.*;
import java.security.cert.X509Certificate;
import java.util.*;

/** Signs the application, checks the result and prints the fingerprint of the key. */
class Sign {
  public static void main(String[] a) throws Exception {
    char[] password = Files.readString(Path.of(a[1])).trim().toCharArray();
    KeyStore store = KeyStore.getInstance("PKCS12");
    try (InputStream in = new FileInputStream(a[0])) { store.load(in, password); }
    X509Certificate certificate = (X509Certificate) store.getCertificate("xplorea");
    var signer = new ApkSigner.SignerConfig.Builder("XPLOREA", (PrivateKey) store.getKey("xplorea", password), List.of(certificate)).build();
    new ApkSigner.Builder(List.of(signer)).setInputApk(new File(a[2])).setOutputApk(new File(a[3])).setMinSdkVersion(24)
        .setV1SigningEnabled(true).setV2SigningEnabled(true).setV3SigningEnabled(true).build().sign();
    var result = new ApkVerifier.Builder(new File(a[3])).setMinCheckedPlatformVersion(24).build().verify();
    if (!result.isVerified()) throw new IllegalStateException("Signature refused: " + result.getErrors());
    System.out.println(HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(certificate.getEncoded())));
  }
}
