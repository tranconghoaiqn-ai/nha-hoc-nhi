"use strict";
/* "Quên PIN?" on the PIN pad. The parent proves who they are with the family account of this device (a link by email, or
   the password), then types a new PIN; sync carries it to the other devices.
   Only the account this device already belongs to counts: another account, or being signed in from before, is not enough,
   since a child may be the one tapping. A device that never had a family account cannot reset the PIN this way. */
const PinReset = (() => {
  const ASKED = "nhaHocNhi.pinReset", HOUR = 36e5;
  let owner = "", cleared = false;
  const err = t => { const e = $("prPinErr"); e.hidden = !t; e.textContent = t || ""; };
  const wanted = () => { try { return JSON.parse(localStorage.getItem(ASKED)); } catch (e) { return null; } };
  const forget = () => { try { localStorage.removeItem(ASKED); } catch (e) {} };
  function open() {
    owner = Sync.owner() || (Account.user && Account.user.id) || ""; cleared = false; err("");
    $("prForm").hidden = true; $("prAuth").hidden = !owner; $("prAuth").textContent = "";
    $("prSay").textContent = owner ? "Ba mẹ xác nhận bằng tài khoản gia đình, rồi đặt mã PIN mới."
      : "Máy này chưa từng đăng nhập tài khoản gia đình, nên app không biết ai là ba mẹ để cho đặt lại PIN. " +
        (FAM.parents.some(p => p.faceAt) ? "Ba mẹ vẫn vào được bằng khuôn mặt: bấm 👪 Ba mẹ rồi nhìn vào camera, sau đó đổi PIN trong Cài đặt." : "Nếu máy khác của nhà mình đang dùng Nhà Học Nhí, ba mẹ thử lại mã PIN của máy đó.");
    /* a PIN with no child behind it, never signed in: nothing to protect yet, so a new PIN can be typed at once */
    if (!owner && !FAM.children.length) { form(); $("prSay").textContent = "Máy này chưa có hồ sơ bé nào, nên ba mẹ đặt luôn mã PIN mới được. Mã gồm 4 chữ số."; return; }
    if (owner) AuthUI.mount($("prAuth"), "pr", { email: Account.user && Account.user.email,
      sent: () => { try { localStorage.setItem(ASKED, JSON.stringify({ at: Date.now(), owner })); } catch (e) {} }, done: proved });
    $("pinReset").classList.add("on");
  }
  /* just signed in: is it this family's account? */
  async function proved() {
    const u = Account.user || (await new Promise(r => setTimeout(() => r(Account.user), 400)));
    if (!u || u.id !== owner) { await Account.signOut(); throw new Error("Đây không phải tài khoản gia đình của máy này. Đăng nhập lại bằng đúng email của nhà mình nhé."); }
    form();
  }
  function form() {
    forget(); cleared = true; err("");
    $("prAuth").hidden = true; $("prForm").hidden = false; $("prPin1").value = $("prPin2").value = "";
    $("prSay").textContent = "Đã xác nhận. Ba mẹ chọn mã PIN mới, 4 chữ số."; $("pinReset").classList.add("on");
  }
  $("prForm").onsubmit = async e => {
    e.preventDefault(); const a = $("prPin1").value;
    if (!cleared) return;
    if (!Family.validPin(a)) return err("Mã PIN gồm đúng 4 chữ số.");
    if (a !== $("prPin2").value) return err("Hai lần nhập chưa giống nhau.");
    if (await Family.pinTaken(FAM, a)) return err("Mã này đang là mã riêng của một bé. Chọn mã khác nhé.");
    await Family.setPin(FAM, a); save(); Pin.unlock(); cleared = false; close(); toast("Đã đổi mã PIN.");
  };
  function close() { cleared = false; $("pinReset").classList.remove("on"); if (on("who")) FaceUI.startLogin(); }
  $("prClose").onclick = close;
  /* back from the link in the mail, on this device, within the hour, with the right account */
  Account.onChange(u => {
    const w = wanted(); if (!u || !w || Account.fromMail !== "login") return;
    if (Date.now() - w.at > HOUR || w.owner !== u.id) return forget();
    if (!cleared && FAM.pin) { owner = u.id; form(); }
  });
  return { open, proved };
})();
