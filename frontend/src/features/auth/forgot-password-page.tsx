import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';

import { Icon } from '../../components/icon';
import { authApi } from './api/auth-api';
import type { ApiError } from '../../lib/api-client';
import heroImage from '../../assets/login-hero.jpg';
import heroPortrait from '../../assets/login-hero-portrait.jpg';

import './login-page.css';
import './components/login-form.css';

const RESET_FLOW_KEY = 'unichat.password-reset';

function readSavedResetFlow(): { step: 1 | 2; email: string } {
  try {
    const raw = sessionStorage.getItem(RESET_FLOW_KEY);
    if (!raw) return { step: 1, email: '' };
    const parsed = JSON.parse(raw) as { step?: unknown; email?: unknown };
    if (parsed.step === 2 && typeof parsed.email === 'string' && parsed.email.trim()) {
      return { step: 2, email: parsed.email };
    }
  } catch { /* ignore storage errors */ }
  return { step: 1, email: '' };
}

function saveResetFlow(next: { step: 1 | 2; email: string } | null): void {
  try {
    if (!next || next.step === 1) sessionStorage.removeItem(RESET_FLOW_KEY);
    else sessionStorage.setItem(RESET_FLOW_KEY, JSON.stringify(next));
  } catch { /* ignore storage errors */ }
}

/**
 * ForgotPasswordPage renders a step-based password recovery flow.
 * Step 1: Input registered email to request a 6-digit OTP.
 * Step 2: Input received OTP and a new password (min 12 characters).
 */
function ForgotPasswordPage() {
  const initialFlow = readSavedResetFlow();
  const [step, setStep] = useState<1 | 2>(initialFlow.step);
  const [email, setEmail] = useState(initialFlow.email);
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const navigate = useNavigate();

  // Mutation to request OTP code
  const requestOtpMutation = useMutation({
    mutationFn: authApi.forgotPassword,
    onSuccess: (_res, variables) => {
      setSuccessMsg('Nếu địa chỉ email đã đăng ký, mã OTP 6 chữ số đã được gửi tới hộp thư của bạn (hiệu lực 5 phút).');
      setErrorMsg(null);
      setStep(2);
      saveResetFlow({ step: 2, email: variables.email });
    },
    onError: (error: ApiError) => {
      setErrorMsg(error.message || 'Yêu cầu gửi mã OTP thất bại. Vui lòng kiểm tra lại email.');
      setSuccessMsg(null);
    },
  });

  // Mutation to verify OTP & reset password
  const resetPasswordMutation = useMutation({
    mutationFn: authApi.resetPassword,
    onSuccess: () => {
      saveResetFlow(null);
      setSuccessMsg('Đặt lại mật khẩu thành công. Hệ thống đang chuyển hướng về trang đăng nhập...');
      setErrorMsg(null);
      setTimeout(() => {
        navigate('/login');
      }, 3000);
    },
    onError: (error: ApiError) => {
      setErrorMsg(error.message || 'Mã OTP không chính xác hoặc đã hết hạn.');
      setSuccessMsg(null);
    },
  });

  const handleRequestOtp = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const emailTrimmed = email.trim();
    if (!emailTrimmed) {
      setErrorMsg('Vui lòng nhập địa chỉ email.');
      return;
    }

    requestOtpMutation.mutate({ email: emailTrimmed });
  };

  const handleResetPassword = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const otpTrimmed = otp.trim();
    if (!otpTrimmed || otpTrimmed.length !== 6) {
      setErrorMsg('Mã OTP phải có đúng 6 ký số.');
      return;
    }
    if (!newPassword) {
      setErrorMsg('Mật khẩu mới không được để trống.');
      return;
    }
    if (newPassword.length < 12 || newPassword.length > 128) {
      setErrorMsg('Mật khẩu mới phải từ 12 đến 128 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Mật khẩu xác nhận không trùng khớp.');
      return;
    }

    resetPasswordMutation.mutate({
      email: email.trim(),
      otp: otpTrimmed,
      newPassword,
    });
  };

  return (
    <div className="login-page">
      {/* Cùng vỏ với màn đăng nhập. Trước đây trang này dùng các lớp
          login-page__bg / __blob / __main / __logo / __badge; khi màn đăng
          nhập được dựng lại, tám lớp đó biến mất và trang này chạy không
          style mà không test nào đổ. */}
      <section className="login-story" aria-label="Giới thiệu UniChat">
        <picture className="login-story__art">
          {/* Ảnh dọc cho khổ điện thoại: ảnh ngang bị cắt ở đó thì điểm
              sáng trung tâm rơi ra ngoài khung. 50 KB so với 118 KB của bản
              ngang, nên máy nhỏ cũng không tải thứ nó không dùng. */}
          <source media="(max-width: 1023px)" srcSet={heroPortrait} />
          <img src={heroImage} alt="" aria-hidden="true" />
        </picture>
        <div className="login-story__inner">
          <div className="login-story__brand">
            <span className="login-story__brand-mark">
              <Icon name="school" size={22} filled />
            </span>
            <span className="login-story__brand-text">
              <strong>UniChat</strong>
              <small>AI Platform</small>
            </span>
          </div>
          <div className="login-story__pitch">
            <h1 className="login-story__title">
              Khôi phục quyền<br />truy cập của bạn.
            </h1>
            <p className="login-story__lede">
              Chúng tôi gửi một mã xác thực tới email của bạn. Nhập mã đó cùng
              mật khẩu mới để quay lại không gian học tập.
            </p>
          </div>
          <span />
        </div>
      </section>

      <main className="login-pane">
        <div className="login-card">
          <div className="login-card__header">
            <h2 className="login-card__title">Khôi phục mật khẩu</h2>
            <p className="login-card__subtitle">
              {step === 1 
                ? 'Nhập email của bạn để nhận mã xác thực OTP' 
                : 'Nhập mã OTP được gửi tới email và mật khẩu mới'}
            </p>
          </div>

          {errorMsg && (
            <div className="login-form__error" role="alert">
              <Icon name="error" size={18} />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="login-form__error" style={{ background: '#ecfdf5', color: '#065f46', border: '1px solid #a7f3d0' }} role="status">
              <Icon name="check_circle" size={18} style={{ color: '#10b981' }} />
              <span>{successMsg}</span>
            </div>
          )}

          {step === 1 ? (
            <form className="login-form" onSubmit={handleRequestOtp}>
              <div className="login-form__field">
                <label className="login-form__label" htmlFor="reset-email">Email tài khoản</label>
                <div className="login-form__input-wrap">
                  <Icon name="mail" size={20} className="login-form__icon" />
                  <input
                    className="login-form__input login-form__input--icon"
                    id="reset-email"
                    name="email"
                    type="email"
                    placeholder="Nhập địa chỉ email của bạn"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    disabled={requestOtpMutation.isPending}
                  />
                </div>
              </div>

              <button
                className="login-form__submit"
                type="submit"
                disabled={requestOtpMutation.isPending}
              >
                {requestOtpMutation.isPending ? 'Đang gửi yêu cầu...' : 'Gửi mã OTP'}
              </button>
            </form>
          ) : (
            <form className="login-form" onSubmit={handleResetPassword}>
              <div className="login-form__field">
                <label className="login-form__label" htmlFor="otp-code">Mã xác thực OTP</label>
                <div className="login-form__input-wrap">
                  <Icon name="password" size={20} className="login-form__icon" />
                  <input
                    className="login-form__input login-form__input--icon"
                    id="otp-code"
                    name="otp"
                    type="text"
                    placeholder="Nhập 6 ký số OTP"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    required
                    maxLength={6}
                    disabled={resetPasswordMutation.isPending}
                  />
                </div>
              </div>

              <div className="login-form__field">
                <label className="login-form__label" htmlFor="new-password">Mật khẩu mới</label>
                <div className="login-form__input-wrap">
                  <Icon name="lock" size={20} className="login-form__icon" />
                  <input
                    className="login-form__input login-form__input--icon login-form__input--password"
                    id="new-password"
                    name="newPassword"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Nhập mật khẩu mới từ 12-128 ký tự"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    disabled={resetPasswordMutation.isPending}
                  />
                  <button
                    className="login-form__toggle-pw"
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    <Icon name={showPassword ? 'visibility' : 'visibility_off'} size={20} />
                  </button>
                </div>
              </div>

              <div className="login-form__field">
                <label className="login-form__label" htmlFor="confirm-password">Xác nhận mật khẩu mới</label>
                <div className="login-form__input-wrap">
                  <Icon name="lock" size={20} className="login-form__icon" />
                  <input
                    className="login-form__input login-form__input--icon login-form__input--password"
                    id="confirm-password"
                    name="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Nhập lại mật khẩu mới"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    disabled={resetPasswordMutation.isPending}
                  />
                </div>
              </div>

              <button
                className="login-form__submit"
                type="submit"
                disabled={resetPasswordMutation.isPending}
              >
                {resetPasswordMutation.isPending ? 'Đang cập nhật mật khẩu...' : 'Xác nhận thay đổi'}
                {!resetPasswordMutation.isPending && <Icon name="check" size={18} />}
              </button>
              <button
                type="button"
                className="login-card__link"
                style={{ alignSelf: 'center', background: 'none', border: 'none', cursor: 'pointer', padding: '4px 0' }}
                onClick={() => {
                  saveResetFlow(null);
                  setStep(1);
                  setOtp('');
                  setErrorMsg(null);
                  setSuccessMsg(null);
                }}
              >
                Nhập lại địa chỉ email khác
              </button>
            </form>
          )}

          <div className="login-card__footer">
            <p>
              Quay lại trang{' '}
              <Link to="/login" className="login-card__link">Đăng nhập</Link>
            </p>
          </div>
        </div>

        <p className="login-pane__badge">
          <Icon name="shield" size={15} />
          Dữ liệu của bạn được bảo mật
        </p>
      </main>
    </div>
  );
}

export default ForgotPasswordPage;
