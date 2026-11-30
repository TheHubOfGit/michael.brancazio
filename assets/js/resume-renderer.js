(function (root) {
    'use strict';

    function esc(value) {
        return String(value ?? '').replace(/[&<>"']/g, function (ch) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
        });
    }

    function formatDateHtml(dates) {
        const parts = String(dates || '').split(/\s+[–-]\s+/);
        if (parts.length === 2) {
            return esc(parts[0]) + ' -<br>' + esc(parts[1]);
        }
        return esc(dates);
    }

    function renderBullets(bullets) {
        if (!Array.isArray(bullets) || !bullets.length) return '';
        return '<ul>' + bullets.map(function (bullet) {
            if (typeof bullet === 'string') return '<li>' + esc(bullet) + '</li>';
            const children = Array.isArray(bullet.children) && bullet.children.length
                ? '<ul>' + bullet.children.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul>'
                : '';
            return '<li>' + esc(bullet.text) + children + '</li>';
        }).join('') + '</ul>';
    }

    function renderMultiRoleCard(job, roles, cardClass) {
        const logoHtml = job.logoFile
            ? '<img class="logo-badge" src="images/' + esc(job.logoFile) + '" alt="' + esc(job.logoAlt || job.org) + '">'
            : '';
        const roleItems = roles.map(function (role, idx) {
            const isLast = idx === roles.length - 1;
            const targetAttr = role.id ? ' data-job-target="' + esc(role.id) + '"' : '';
            return (
                '<div class="role-item">' +
                    '<div class="role-connector">' +
                        '<div class="role-dot"></div>' +
                        (isLast ? '' : '<div class="role-line"></div>') +
                    '</div>' +
                    '<div class="role-details"' + targetAttr + '>' +
                        '<div class="experience-header">' +
                            '<div class="experience-title">' + esc(role.title) + '</div>' +
                            '<div class="experience-date">' + formatDateHtml(role.dates) + '</div>' +
                        '</div>' +
                        '<div class="experience-company" style="margin-top: 4px;">' + esc(job.org) + '</div>' +
                        '<div class="experience-description" style="margin-top: 8px;">' + renderBullets(role.bullets) + '</div>' +
                    '</div>' +
                '</div>'
            );
        }).join('');

        return (
            '<div class="card ' + cardClass + '">' +
                logoHtml +
                '<div class="card-scrollable-content">' +
                    '<div class="role-progression">' + roleItems + '</div>' +
                '</div>' +
            '</div>'
        );
    }

    function renderSingleRoleCard(job, role, cardClass, useHeader) {
        const targetAttr = role.id && cardClass ? ' data-job-target="' + esc(role.id) + '"' : '';
        const logoHtml = job.logoFile
            ? '<img class="logo-badge" src="images/' + esc(job.logoFile) + '" alt="' + esc(job.logoAlt || job.org) + '">'
            : '';
        const titleDateHtml = useHeader
            ? '<div class="experience-header">' +
                  '<div class="experience-title">' + esc(role.title) + '</div>' +
                  '<div class="experience-date">' + formatDateHtml(role.dates) + '</div>' +
              '</div>'
            : '<div class="experience-title">' + esc(role.title) + '</div>' +
              '<div class="experience-date">' + formatDateHtml(role.dates) + '</div>';

        return (
            '<div class="card' + (cardClass ? ' ' + cardClass : '') + '"' + targetAttr + '>' +
                logoHtml +
                '<div class="card-scrollable-content">' +
                    '<div class="experience-card">' +
                        titleDateHtml +
                        '<div class="experience-company">' + esc(job.org) + '</div>' +
                        '<div class="experience-description">' + renderBullets(role.bullets) + '</div>' +
                    '</div>' +
                '</div>' +
            '</div>'
        );
    }

    function renderBucket(jobs, bucket, cardClass, useHeader) {
        const html = [];
        for (const job of jobs) {
            const roles = (job.roles || []).filter(function (r) { return r.bucket === bucket; });
            if (!roles.length) continue;
            if (roles.length > 1) {
                html.push(renderMultiRoleCard(job, roles, cardClass));
            } else {
                html.push(renderSingleRoleCard(job, roles[0], cardClass, useHeader));
            }
        }
        return html.join('');
    }

    function membershipIconSvg(iconName) {
        if (iconName === 'building') {
            return '<svg class="cert-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>';
        }
        if (iconName === 'shield') {
            return '<svg class="cert-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>';
        }
        return '<svg class="cert-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>';
    }

    function renderEducationSkills(data) {
        const eduItems = (data.education || []).map(function (edu, idx) {
            const divider = idx > 0
                ? '<div style="border-bottom: 1px solid rgba(255, 255, 255, 0.1); margin: 22px 0;"></div>'
                : '';
            return divider +
                '<div class="experience-card"' + (idx > 0 ? ' style="margin-top: 16px;"' : '') + '>' +
                    '<div class="experience-title">' + esc(edu.degree) + '</div>' +
                    '<div class="experience-date">' + esc(edu.date) + '</div>' +
                    '<div class="experience-company">' + esc(edu.school) + '</div>' +
                '</div>';
        }).join('');

        const eduLogo = data.education && data.education[0] && data.education[0].logoFile
            ? '<img class="logo-badge" src="images/' + esc(data.education[0].logoFile) + '" alt="Hofstra University Logo">'
            : '';

        const eduCard =
            '<div class="card" data-job-target="education">' +
                eduLogo +
                '<div class="card-scrollable-content">' +
                    '<div class="card-section-title">Education</div>' +
                    eduItems +
                '</div>' +
            '</div>';

        const skillsHtml = (data.skillTags || []).map(function (skill) {
            const idAttr = skill.id ? ' id="' + esc(skill.id) + '"' : '';
            if (skill.tooltipLines && skill.tooltipLines.length) {
                const tooltipCls = 'tooltip-text' + (skill.tooltipClass ? ' ' + esc(skill.tooltipClass) : '');
                return (
                    '<span class="skill-with-tooltip">' +
                        '<div class="skill-tag"' + idAttr + '>' + esc(skill.name) + '</div>' +
                        '<span class="' + tooltipCls + '">' +
                            (skill.tooltipTitle ? '<strong>' + esc(skill.tooltipTitle) + '</strong><br>' : '') +
                            skill.tooltipLines.map(esc).join('<br>') +
                        '</span>' +
                    '</span>'
                );
            }
            return '<div class="skill-tag"' + idAttr + '>' + esc(skill.name) + '</div>';
        }).join('');

        const skillsCard =
            '<div class="card">' +
                '<div class="card-scrollable-content">' +
                    '<div class="card-section-title">Technical Skills</div>' +
                    '<div class="skills-list">' + skillsHtml + '</div>' +
                '</div>' +
            '</div>';

        const certsHtml = (data.certifications || []).map(function (cert) {
            const iconHtml = cert.logoFile
                ? '<img class="cert-icon" src="images/' + esc(cert.logoFile) + '" alt="' + esc(cert.logoAlt || cert.sub) + '">'
                : '';
            return (
                '<div class="cert-item">' +
                    iconHtml +
                    '<div>' +
                        '<div class="cert-title">' + esc(cert.name) + '</div>' +
                        '<div class="cert-issuer">' + esc(cert.sub) + '</div>' +
                    '</div>' +
                '</div>'
            );
        }).join('');

        const certsCard =
            '<div class="card">' +
                '<div class="card-section-title">Certifications</div>' +
                '<div class="card-scrollable-content">' +
                    '<div class="certifications-list">' + certsHtml + '</div>' +
                '</div>' +
            '</div>';

        const membershipsHtml = (data.memberships || []).map(function (m) {
            return (
                '<div class="cert-item">' +
                    membershipIconSvg(m.icon) +
                    '<div>' +
                        '<div class="cert-title">' + esc(m.name) + '</div>' +
                        '<div class="cert-issuer">' + esc(m.sub) + '</div>' +
                    '</div>' +
                '</div>'
            );
        }).join('');

        const membershipsCard =
            '<div class="card">' +
                '<div class="card-scrollable-content">' +
                    '<div class="card-section-title">Professional Memberships</div>' +
                    '<div class="certifications-list">' + membershipsHtml + '</div>' +
                '</div>' +
            '</div>';

        return eduCard + skillsCard + certsCard + membershipsCard;
    }

    function applyResumeData(data) {
        if (!data || !Array.isArray(data.jobs)) return;
        const doc = root.document;
        const currentEl = doc.getElementById('current-experience-container');
        const previousEl = doc.getElementById('previous-experience-container');
        const consultingEl = doc.getElementById('consulting-experience-container');
        const eduSkillsEl = doc.getElementById('education-skills-container');

        if (currentEl) {
            const html = renderBucket(data.jobs, 'current', 'card-large', true);
            if (html) currentEl.innerHTML = html;
        }
        if (previousEl) {
            const html = renderBucket(data.jobs, 'previous', 'card-wide', true);
            if (html) previousEl.innerHTML = html;
        }
        if (consultingEl) {
            consultingEl.innerHTML = renderBucket(data.jobs, 'consulting', '', false);
        }
        if (eduSkillsEl && Array.isArray(data.education) && Array.isArray(data.skillTags)) {
            eduSkillsEl.innerHTML = renderEducationSkills(data);
        }

        root.__PORTFOLIO_RESUME_DATA__ = data;
        root.dispatchEvent(new Event('resize'));
        doc.dispatchEvent(new CustomEvent('resume:rendered', { detail: data }));
    }

    async function loadCanonicalResume() {
        const workerBase = typeof CHATBOT_WORKER_URL === 'string'
            ? CHATBOT_WORKER_URL
            : (typeof root.CHATBOT_WORKER_URL === 'string' ? root.CHATBOT_WORKER_URL : '');
        const base = workerBase ? workerBase.replace(/\/+$/, '') : '';
        if (!base || typeof root.fetch !== 'function') return;
        try {
            const response = await root.fetch(base + '/api/resume?site=portfolio', {
                headers: { Accept: 'application/json' }
            });
            if (!response.ok) return;
            const data = await response.json();
            applyResumeData(data);
        } catch {
            // Keep the server-safe static fallback HTML already in the page.
        }
    }

    if (root.document) {
        if (root.document.readyState === 'loading') {
            root.document.addEventListener('DOMContentLoaded', loadCanonicalResume);
        } else {
            loadCanonicalResume();
        }
    }
})(window);
