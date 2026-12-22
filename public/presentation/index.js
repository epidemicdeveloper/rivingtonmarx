(() => {
      const payload = document.querySelector('#presentation-data');
      if (!payload) return;
      const { indexPreviews, groups, projectStories, studioPhotoGroups, workPaths = [] } = JSON.parse(payload.textContent);
      const decoder = document.createElement('textarea');
      const decodeText = (value) => {
        decoder.innerHTML = value ?? '';
        return decoder.value;
      };
      const hasWork = groups.work.entries.length > 0;
      const presentation = document.querySelector('.presentation');
      const aboutSlide = Number(presentation?.dataset.aboutSlide ?? -1);
      const aboutPaths = JSON.parse(presentation?.dataset.aboutPaths ?? '[]');
      const directAbout = Number.isInteger(aboutSlide) && aboutSlide >= 0 && aboutSlide < groups.about.entries.length;
      const directWork = presentation?.dataset.workRoute;
      const directProject = directWork ? workPaths.indexOf(directWork) : -1;
      const workIndexFromHistory = () => {
        const index = history.state?.rivingtonWorkIndex;
        return Number.isInteger(index) && groups.work.entries[index] ? index : 0;
      };
      let activeGroup = directAbout ? 'about' : hasWork ? 'work' : 'intro';
      let activeIndex = directAbout ? aboutSlide : directProject >= 0 ? directProject : workIndexFromHistory();
      let dragStart = 0;
      let dragBase = 0;
      let dragDistance = 0;
      let dragging = false;
      let swapTimer = null;
      let sectionWheelLock = false;
      let readingWheel;
      const wheelGestureGap = 160;
      let copyEdgeScrolls = 0;
      let copyEdgeScrollStartedAt = 0;
      const copyScrollsToChangeSlide = 10;
      const copyEdgeScrollDuration = 350;

      const root = document.documentElement;
      const site = document.querySelector('.site');
      const stageHeading = site.querySelector('h1.visually-hidden');
      const leftRail = document.querySelector('.left-rail');
      const stage = document.querySelector('.right-stage');
      const viewport = document.querySelector('.stage-viewport');
      const track = document.querySelector('.media-track');
      const copy = document.querySelector('.copy-stack');
      const copyViewport = document.querySelector('.copy-viewport');
      const copyTrack = document.querySelector('.copy-track');
      const title = document.querySelector('.title');
      const description = document.querySelector('.description');
      const meta = document.querySelector('.meta');
      const counter = document.querySelector('.counter');
      const progress = document.querySelector('.progress-line span');
      const prev = document.querySelector('.arrow--prev');
      const next = document.querySelector('.arrow--next');
      const navButtons = [...document.querySelectorAll('.nav-button[data-group]')];
      const aboutNavLink = aboutPaths[0] && [...document.querySelectorAll('.stage-nav .nav-button[href]')]
        .find(link => link.getAttribute('href') === aboutPaths[0]);
      const workNavLink = document.querySelector('.stage-nav .nav-button[href="/work"]');
      const indexOverlay = document.querySelector('.index-overlay');
      indexOverlay.inert = true;
      indexOverlay.setAttribute('role', 'dialog');
      indexOverlay.setAttribute('aria-modal', 'true');
      indexOverlay.setAttribute('aria-label', 'Project index');
      const indexButton = document.querySelector('.stage-nav button.index-button');
      const home = document.querySelector('.study-home');
      const homeView = document.querySelector('.home-view');
      const homeBrand = document.querySelector('.home-brand');
      const homeLearn = document.querySelector('.home-learn');
      const services = document.querySelector('.services-menu:not(.navigation-submenu)');
      const servicesMenu = services?.querySelector('details');
      if (servicesMenu) {
        services.addEventListener('pointerenter', event => {
          if (event.pointerType === 'mouse') servicesMenu.open = true;
        });
        services.addEventListener('pointerleave', event => {
          if (event.pointerType === 'mouse' && !services.querySelector(':focus-visible')) servicesMenu.open = false;
        });
      }
      const servicesLink = services?.querySelector('.services-menu__link');
      const hideHomeLearn = () => { homeLearn.hidden = true; };
      homeView.addEventListener('pointermove', event => {
        if (event.pointerType !== 'mouse') return;
        homeLearn.style.left = Math.max(32, Math.min(innerWidth - 32, event.clientX)) + 'px';
        homeLearn.style.top = Math.max(32, Math.min(innerHeight - 32, event.clientY)) + 'px';
        homeLearn.hidden = false;
      });
      homeView.addEventListener('pointerleave', hideHomeLearn);
      const homeIndex = document.querySelector('button.home-index');
      const homeMenu = document.querySelector('.home-menu');
      const returnHome = document.querySelector('.left-rail .brand');
      const enterSite = () => {
        if (home.classList.contains('is-away')) return;
        hideHomeLearn();
        home.inert = true;
        site.inert = false;
        home.classList.add('is-away');
      };
      const openHomeDestination = (group, index = 0, syncUrl = true) => {
        if (homeMenu.open) homeMenu.close();
        setGroup(group, index, syncUrl);
        enterSite();
        const navTarget = navButtons.find(button => button.dataset.group === group);
        (navTarget ?? (group === 'services' ? servicesLink : null) ?? viewport).focus({ preventScroll: true });
      };
      const indexClose = document.querySelector('.index-close');
      const projectList = document.querySelector('.project-list');
      const indexPreview = document.querySelector('.index-preview');
      const indexImage = indexPreview.querySelector('img');
      const indexCount = document.querySelector('.index-count');
      const indexTitle = document.querySelector('.index-preview__title');
      const indexMeta = document.querySelector('.index-preview__meta');
      const projectView = document.querySelector('.project-view');
      projectView.inert = true;
      const projectClose = document.querySelector('.project-close');
      const projectGallery = document.querySelector('.project-gallery');
      const projectGalleryTrack = document.querySelector('.project-gallery__track');
      const projectGalleryPosition = document.querySelector('.project-gallery__position span');
      const galleryPrev = document.querySelector('.gallery-prev');
      const galleryNext = document.querySelector('.gallery-next');
      const projectStory = document.querySelector('.project-story');
      const projectStoryTrack = document.querySelector('.project-story__track');
      const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const focusOpenedDialog = (dialog, control) => {
        const animations = dialog.getAnimations();
        Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
          if (!dialog.inert) control.focus({ preventScroll: true });
        });
      };
      let openProjectIndex = 0;
      let galleryIndex = 0;
      let galleryWheelLock = false;

      const pad = (value) => String(value).padStart(2, '0');
      const horizontalCopyGroups = new Set(['work', 'about', 'approach', 'studio', 'intro', 'services']);
      const studioEntries = groups.studio.entries;
      const studioSlides = studioPhotoGroups.flatMap((photos, copyIndex) => [
        { ...studioEntries[copyIndex], copyIndex },
        ...photos.map(([file, alt]) => ({
          ...studioEntries[copyIndex], copyIndex, image: file, alt
        }))
      ]);
      const currentEntries = () => activeGroup === 'studio' ? studioSlides : groups[activeGroup].entries;
      const activeCopyIndex = () => currentEntries()[activeIndex]?.copyIndex ?? activeIndex;
      function renderContactDetails(contact) {
        const icons = {
          phone: '<path d="M21 16.4v2.9a2 2 0 0 1-2.2 2A17 17 0 0 1 3 5.2 2 2 0 0 1 5 3h2.9l1.4 4.7-2 1.7a13 13 0 0 0 7.3 7.3l1.7-2z"/>',
          email: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
          address: '<path d="M20 10c0 5-8 10-8 10S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
          hours: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
        };
        const row = (kind, content) => content ? `<li><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[kind]}</svg><div>${content}</div></li>` : '';
        const link = (text, href) => text && href ? `<a href="${href}">${text}</a>` : text;
        const hours = [contact.hoursHeading && `<strong>${contact.hoursHeading}</strong>`, contact.hours].filter(Boolean).join('\n');
        const studioMap = contact.studioMap ? `<div class="contact-studio">
          ${contact.studioHeading ? `<h3>${contact.studioHeading}</h3>` : ''}
          <iframe class="contact-studio__map${contact.mapGrayscale === '1' ? ' is-grayscale' : ''}" src="${contact.studioMap}" title="Google Maps showing the studio location" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
        </div>` : '';
        return `<ul class="contact-list" aria-label="Contact details">${[
          row('phone', link(contact.phone, contact.phoneLink)),
          row('email', link(contact.email, contact.emailLink)),
          row('address', link(contact.address, contact.mapLink)),
          row('hours', hours),
        ].join('')}</ul>${studioMap}`;
      }
      const usesHorizontalCopy = () => horizontalCopyGroups.has(activeGroup);
      const slideStep = () => viewport.clientWidth;
      const targetX = () => -(activeIndex * slideStep());
      const copyTargetX = () => -(activeCopyIndex() * 100);

      const copyPanelMarkup = (entry, index) => {
        if (activeGroup === 'about') {
          const titleTag = 'h2';
          const subtitleTag = index === 0 ? 'h3' : 'p';
          const paragraphs = entry.paragraphs.map(paragraph => {
            if (typeof paragraph === 'string') return `<p>${paragraph}</p>`;
            return `<blockquote class="about-quote">
              <span class="about-quote__mark" aria-hidden="true">“</span>
              <p>${paragraph.quote}</p>
            </blockquote>`;
          }).join('');
          return `<section class="copy-panel copy-panel--about" tabindex="0" aria-hidden="${index !== activeCopyIndex()}">
            <${titleTag} class="title">${entry.title}</${titleTag}>
            <${subtitleTag} class="about-subtitle">${entry.subtitle}</${subtitleTag}>
            <div class="about-body">${paragraphs}</div>
          </section>`;
        }
        const isService = activeGroup === 'services';
        const serviceBody = entry.serviceBody ? `<div class="service-body">${entry.serviceBody}</div>` : '';
        const heading = entry.editorial
          ? `<blockquote class="title editorial-quote">${entry.title}</blockquote>`
          : entry.principles ? `<h2 class="title">${entry.title}</h2>`
          : entry.title ? `<h2 class="title${entry.featured ? ' title--featured' : ''}">${entry.title}</h2>` : '';
        const links = entry.links?.length ? '<div class="editorial-links">' + entry.links.map(([label, href]) => '<a href="' + href + '">' + label + '</a>').join('') + '</div>' : '';
        const details = entry.editorial || !entry.meta.length ? '' : `<div class="meta">${entry.meta.map(([key, value]) => `<div class="meta__item"><span class="meta__key">${key}</span><span class="meta__value">${value}</span></div>`).join('')}</div>`;
        const railQuote = entry.railQuote ? `<figure class="home-rail-quote"><blockquote>“${entry.railQuote[0]}”</blockquote><figcaption>${entry.railQuote[1]}</figcaption></figure>` : '';
        return `<section class="copy-panel${isService ? ' copy-panel--service' : ''}${isService && entry.slug ? ' copy-panel--service-detail' : ''}${entry.editorial ? ' copy-panel--editorial' : ''}${entry.principles ? ' copy-panel--principles' : ''}"${isService ? ' tabindex="0"' : ''} aria-hidden="${index === activeCopyIndex() ? 'false' : 'true'}">${heading}${entry.description ? `<p class="description">${entry.description}</p>` : ""}${details}${railQuote}${serviceBody}${links}</section>`;
      };

      let serviceSlideTransition;
      const renderCopyTrack = () => {
        serviceSlideTransition = undefined;
        copyTrack.classList.remove('is-sliding');
        copyTrack.innerHTML = groups[activeGroup].entries.map(copyPanelMarkup).join('');
        copyTrack.dataset.group = activeGroup;
      };

      const updateCopyTrack = () => {
        if (copyTrack.dataset.group !== activeGroup) renderCopyTrack();
        const target = `translate3d(${copyTargetX()}%, 0px, 0px)`;
        if (copyTrack.style.transform !== target) {
          const slidingService = activeGroup === 'services' && !reduceMotion;
          copyTrack.classList.toggle('is-sliding', slidingService);
          copyTrack.style.transform = target;
          if (slidingService) {
            const transition = copyTrack.getAnimations().find(animation => animation.transitionProperty === 'transform');
            serviceSlideTransition = transition;
            const revealScrollbar = () => {
              if (serviceSlideTransition === transition) copyTrack.classList.remove('is-sliding');
            };
            if (transition) transition.finished.then(revealScrollbar, revealScrollbar);
            else revealScrollbar();
          }
        }
        [...copyTrack.children].forEach((panel, index) => {
          panel.inert = index !== activeCopyIndex();
          panel.setAttribute('aria-hidden', String(panel.inert));
        });
      };

      const buildSlide = (entry, index) => {
        const node = document.createElement('article');
        node.className = 'slide';
        node.dataset.index = index;
        if (entry.second) node.classList.add('slide--diptych');
        if (activeGroup === 'about') node.classList.add('slide--about');
        if (entry.step) { node.classList.add('slide--step'); node.dataset.step = entry.step; }
        if (entry.contact) node.classList.add('slide--contact');
        const isWork = activeGroup === 'work';
        const quote = entry.testimonial;
        if (isWork) node.classList.add('slide--work');
        const testimonial = quote ? `<figure class="slide__testimonial"><blockquote>“${quote}”</blockquote>${entry.attribution ? `<figcaption>${entry.attribution}</figcaption>` : ''}</figure>` : '';
        const firstMedia = entry.texture
          ? '<div class="slide__media slide__media--woven" aria-hidden="true"></div>'
          : `<div class="slide__media"><img src="${entry.image}" alt="${entry.alt}"${entry.contact ? ' draggable="false"' : ''} ${index ? 'loading="lazy"' : ''} decoding="async">${testimonial}</div>`;
        const secondMedia = entry.second ? `<div class="slide__media"><img src="${entry.second}" alt="${entry.secondAlt ?? ''}" loading="lazy" decoding="async"></div>` : '';
        const contact = entry.contact ? `<div class="slide__cta"><span>Begin a conversation.</span><a href="/quote">Contact the studio <b aria-hidden="true">↗</b></a></div>` : '';
        const overlay = entry.principles ? '<div class="slide__feature" tabindex="0" role="region" aria-label="Design principles" inert><div class="principle-cards">' + entry.principles.map((item, cardIndex) =>
          `<section class="principle-card"><button class="principle-card__toggle" type="button" aria-expanded="false" aria-controls="principle-copy-${cardIndex}"><span class="principle-card__title">${item.title}</span><span class="principle-card__tagline">${item.description}</span><span class="principle-card__icon" aria-hidden="true"></span></button><div class="principle-card__reveal" id="principle-copy-${cardIndex}" inert><div><div class="principle-card__content">${item.content}</div></div></div></section>`
        ).join('') + '</div></div>' : '';
        node.innerHTML = `${firstMedia}${secondMedia}<div class="slide__shade"></div>${contact}${overlay}${entry.short ? `<div class="slide__caption"><strong>${entry.short}</strong></div>` : ""}`;
        if (isWork) {
          const view = document.createElement('button');
          view.type = 'button';
          view.className = 'work-view';
          view.innerHTML = '<span class="slide__open" aria-hidden="true">Open project ↗</span>';
          view.tabIndex = -1;
          view.setAttribute('aria-label', 'View ' + decodeText(entry.short));
          view.addEventListener('click', (event) => {
            if (index === activeIndex && (event.detail === 0 || dragDistance < 8)) {
              openProject(index);
            }
          });
          node.append(view);
        }
        return node;
      };

      const renderTrack = () => {
        track.innerHTML = '';
        currentEntries().forEach((entry, index) => track.appendChild(buildSlide(entry, index)));
        requestAnimationFrame(() => {
          track.style.transform = `translate3d(${targetX()}px,0,0)`;
          updateActiveSlides();
        });
      };

      const renderCopy = (immediate = false) => {
        const entry = currentEntries()[activeIndex];
        const apply = () => {
          returnHome.querySelector('img').src = activeGroup === 'work' ? '/assets/study10-rivington-marx-logo-white.png' : '/assets/study10-rivington-marx-logo.png';
          root.style.setProperty('--accent', entry.accent);
          leftRail.classList.toggle('has-horizontal-copy', usesHorizontalCopy());
          leftRail.classList.toggle('is-contact', activeGroup === 'contact');
          if (activeGroup === 'work') {
            leftRail.style.setProperty('--rail-bg', entry.panel);
            leftRail.style.setProperty('--rail-ink', 'var(--cream)');
            leftRail.style.setProperty('--rail-muted', 'rgba(242,239,230,.82)');
            leftRail.style.setProperty('--rail-line', 'rgba(242,239,230,.28)');
          } else {
            ['--rail-bg', '--rail-ink', '--rail-muted', '--rail-line'].forEach((property) => leftRail.style.removeProperty(property));
          }
          aboutNavLink?.classList.toggle('is-active', activeGroup === 'about');
          workNavLink?.classList.toggle('is-active', activeGroup === 'work');
          if (usesHorizontalCopy()) {
            updateCopyTrack();
            if (activeGroup === 'about') {
              const slideHeading = copyTrack.querySelector('.copy-panel[aria-hidden="false"] .title');
              if (stageHeading && slideHeading) stageHeading.textContent = slideHeading.textContent;
            } else if (stageHeading && activeGroup === 'work' && projectView.inert) {
              stageHeading.textContent = 'Work';
            }
          } else {
            title.innerHTML = entry.title;
            description.textContent = decodeText(entry.description);
            meta.innerHTML = entry.contact ? renderContactDetails(entry.contact) : entry.meta.map(([key, value]) => `<div class="meta__item"><span class="meta__key">${key}</span><span class="meta__value">${value}</span></div>`).join('');
          }
          counter.textContent = `${pad(activeIndex + 1)} — ${pad(currentEntries().length)}`;
          progress.style.transform = `scaleX(${(activeIndex + 1) / currentEntries().length})`;
          prev.disabled = activeIndex === 0;
          next.disabled = activeIndex === currentEntries().length - 1;
          copy.classList.remove('is-switching');
          copyViewport.classList.remove('is-switching');
        };
        if (immediate || reduceMotion || usesHorizontalCopy()) apply();
        else {
          copy.classList.add('is-switching');
          setTimeout(apply, 230);
        }
      };

      const updateActiveSlides = () => {
        [...track.children].forEach((slide, index) => {
          const active = index === activeIndex;
          slide.classList.toggle('is-active', active);
          slide.inert = !active;
          const feature = slide.querySelector('.slide__feature');
          if (feature) feature.inert = !active;
          const view = slide.querySelector('.work-view');
          if (view) view.tabIndex = active ? 0 : -1;
        });
      };

      const aboutUrl = (index) => aboutPaths[index] ?? (index === 0 ? '/#about' : `/#about-${index}`);
      const browserUrl = () => location.pathname + location.search + location.hash;
      const currentProjectPath = () => location.pathname.replace(/%[a-f\d]{2}/gi, escape => escape.toLowerCase());
      const currentWorkView = () => history.state?.rivingtonWorkView;
      const isWorkLocation = () => location.pathname === '/work' || workPaths.includes(currentProjectPath());
      const metadataPath = () => location.pathname.replace(/%[a-f\d]{2}/gi, escape => escape.toLowerCase());
      let lastMetadataPath = metadataPath();
      let metadataRequest;
      const draftPath = document.querySelector('.preview-exit') ? lastMetadataPath : null;
      let draftMetadata;
      const setMetadata = ({ title, description }) => {
        if (typeof title === 'string') document.title = title;
        const meta = document.querySelector('meta[name="description"]');
        if (!description) {
          meta?.remove();
        } else if (meta) {
          meta.content = description;
        } else {
          const element = document.createElement('meta');
          element.name = 'description';
          element.content = description;
          document.head.append(element);
        }
      };
      const syncMetadata = async () => {
        const path = metadataPath();
        if (path === lastMetadataPath) return;
        if (lastMetadataPath === draftPath) {
          draftMetadata = { title: document.title, description: document.querySelector('meta[name="description"]')?.content };
        }
        lastMetadataPath = path;
        metadataRequest?.abort();
        if (path === draftPath && draftMetadata) {
          setMetadata(draftMetadata);
          return;
        }
        const request = new AbortController();
        metadataRequest = request;
        try {
          const response = await fetch(`/api/presentation-metadata?path=${encodeURIComponent(path)}`, { signal: request.signal });
          if (!response.ok) return;
          const metadata = await response.json();
          if (!request.signal.aborted && metadataPath() === path) setMetadata(metadata);
        } catch {
          // Navigation remains usable if WordPress metadata is temporarily unavailable.
        }
      };
      const pushUrl = (url, state = null) => {
        if (browserUrl() !== url || (state && state.rivingtonWorkView !== currentWorkView())) {
          history.pushState(state, '', url);
          syncMetadata();
        }
      };
      const syncSectionUrl = (previousGroup, selectProject = false) => {
        if (activeGroup === 'work' && workPaths.some(Boolean)) {
          const path = selectProject && workPaths[activeIndex];
          // The same canonical URL can show the selected card or its story.
          if (path) pushUrl(path, { rivingtonWorkView: 'deck' });
          else pushUrl('/work');
        } else if (activeGroup === 'about' && aboutPaths.length) pushUrl(aboutUrl(activeIndex));
        else if (isWorkLocation() || (previousGroup === 'about' && aboutPaths.length)) {
          pushUrl(`/#${activeGroup}`);
        }
      };

      const goTo = (index, syncUrl = true) => {
        const max = currentEntries().length - 1;
        const target = Math.max(0, Math.min(max, index));
        if (target === activeIndex) {
          if (syncUrl && activeGroup === 'about') syncSectionUrl(activeGroup);
          return;
        }
        readingWheel = undefined;
        copyEdgeScrolls = 0;
        activeIndex = target;
        track.style.transform = `translate3d(${targetX()}px,0,0)`;
        updateActiveSlides();
        renderCopy();
        preloadNearby();
        if (syncUrl && (activeGroup === 'work' || activeGroup === 'about')) syncSectionUrl(activeGroup, true);
      };

      const setGroup = (name, index = 0, syncUrl = true) => {
        if (!Object.hasOwn(groups, name) || (name === 'work' && !hasWork)) return;
        if (name === activeGroup) {
          goTo(index, syncUrl && name !== 'work');
          if (syncUrl && name === 'work') syncSectionUrl(name);
          return;
        }
        const previousGroup = activeGroup;
        clearTimeout(swapTimer);
        readingWheel = undefined;
        copyEdgeScrolls = 0;
        stage.classList.add('is-swapping');
        copy.classList.add('is-switching');
        copyViewport.classList.add('is-switching');
        activeGroup = name;
        activeIndex = index;
        if (syncUrl) syncSectionUrl(previousGroup);
        servicesLink?.classList.toggle('is-active', name === 'services');
        navButtons.forEach((button) => button.classList.toggle('is-active', button.dataset.group === name));
        swapTimer = setTimeout(() => {
          renderTrack();
          renderCopy(true);
          requestAnimationFrame(() => stage.classList.remove('is-swapping'));
        }, reduceMotion ? 0 : 360);
      };

      const preloadNearby = () => {
        [activeIndex - 1, activeIndex + 1].forEach((index) => {
          const entry = currentEntries()[index];
          if (entry) [entry.image, entry.second].filter(Boolean).forEach((src) => { const image = new Image(); image.src = decodeText(src); });
        });
      };

      const renderIndex = () => {
        projectList.innerHTML = '';
        indexCount.textContent = `${pad(groups.work.entries.length)} selected stories`;
        groups.work.entries.forEach((entry, index) => {
          const button = document.createElement('button');
          button.className = `project-link${index === activeIndex && activeGroup === 'work' ? ' is-active' : ''}`;
          button.type = 'button';
          button.innerHTML = `<span class="project-link__no">${pad(index + 1)}</span><span class="project-link__title">${entry.short}</span><span class="project-link__type">${entry.tag.split('/')[1] ?? ''}</span>`;
          const preview = () => showIndexPreview(index);
          button.addEventListener('mouseenter', preview);
          button.addEventListener('focus', preview);
          button.addEventListener('click', () => {
            const previousGroup = activeGroup;
            activeGroup = 'work';
            activeIndex = index;
            syncSectionUrl(previousGroup, true);
            servicesLink?.classList.remove('is-active');
            navButtons.forEach((item) => item.classList.toggle('is-active', item.dataset.group === 'work'));
            renderTrack();
            renderCopy(true);
            enterSite();
            setIndex(false);
          });
          projectList.appendChild(button);
        });
      };

      let indexPreviewTimer;
      const showIndexPreview = (index) => {
        const entry = groups.work.entries[index];
        const preview = indexPreviews[index];
        clearTimeout(indexPreviewTimer);
        indexPreview.classList.add('is-changing');
        indexPreviewTimer = setTimeout(() => {
          indexImage.style.objectPosition = preview?.position ?? '';
          indexImage.src = decodeText(preview?.src ?? entry.image);
          indexImage.alt = decodeText(preview?.alt ?? entry.alt);
          indexTitle.textContent = decodeText(entry.short);
          indexMeta.textContent = decodeText(entry.tag);
          indexPreview.classList.remove('is-changing');
        }, reduceMotion ? 0 : 190);
        [...projectList.children].forEach((item, itemIndex) => item.classList.toggle('is-active', itemIndex === index));
      };

      const setIndex = (open) => {
        if (open && !hasWork) return;
        if (open) renderIndex();
        indexOverlay.classList.toggle('is-open', open);
        indexOverlay.setAttribute('aria-hidden', String(!open));
        indexOverlay.inert = !open;
        if (open) {
          home.dataset.indexWasActive = String(!home.inert);
          home.inert = true;
          site.inert = true;
        } else {
          home.inert = home.dataset.indexWasActive !== 'true' || home.classList.contains('is-away');
          site.inert = !home.inert;
        }
        [indexButton, homeIndex].forEach(button => button?.setAttribute('aria-expanded', String(open)));
        if (open) { showIndexPreview(activeGroup === 'work' ? activeIndex : 0); focusOpenedDialog(indexOverlay, indexClose); }
        else ((home.inert ? indexButton : homeIndex) ?? viewport).focus();
      };

      const renderProjectGallery = () => {
        const story = projectStories[openProjectIndex];
        projectGalleryTrack.innerHTML = story.gallery.map(([src, alt, width, height], imageIndex) => `<figure class="project-gallery__slide${imageIndex === 0 ? ' is-active' : ''}"><img src="${src}" alt="${alt}" ${width ? `width="${width}" height="${height}"` : ''} ${imageIndex ? 'loading="lazy"' : ''} decoding="async"><span class="project-gallery__shade"></span></figure>`).join('');
      };

      const projectFactsMarkup = details => `<dl class="project-facts">${details.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>`;
      const renderProjectStory = () => {
        const story = projectStories[openProjectIndex];
        if (story.body !== undefined) {
          const credits = [story.location, story.photographer].filter(Boolean);
          projectStoryTrack.innerHTML = `<section class="story-panel">
            <h2>${story.title}</h2>
            ${credits.length ? `<div class="project-credits">${credits.map(credit => `<p>${credit}</p>`).join('')}</div>` : ''}
            ${story.body}
          </section>`;
          return;
        }
        if (story.facts) {
          projectStoryTrack.innerHTML = `<section class="story-panel">
            <h2>${story.title}</h2>
            <div class="project-credits">
              <p>${story.location}</p>
              <p>${story.photographer}</p>
            </div>
            <h3 class="project-concept-title">${story.conceptLabel}</h3>
            ${story.concept.map(paragraph => `<p>${paragraph}</p>`).join('')}
          </section>
          <section class="story-panel story-panel--facts">
            ${projectFactsMarkup(story.facts)}
            <p class="project-renovation">${story.renovation}</p>
          </section>`;
          return;
        }
        projectStoryTrack.innerHTML = story.chapters.map((chapter, chapterIndex) => `<section class="story-panel"><${chapterIndex ? 'h3' : 'h2'}>${chapter.title}</${chapterIndex ? 'h3' : 'h2'}>${chapter.copy.map(paragraph => `<p>${paragraph}</p>`).join('')}${chapter.details ? projectFactsMarkup(chapter.details) : ''}</section>`).join('');
      };

      const updateGallery = (index) => {
        const total = projectStories[openProjectIndex].gallery.length;
        galleryIndex = Math.max(0, Math.min(total - 1, index));
        projectGalleryTrack.style.transform = `translate3d(0,${-(galleryIndex * 100)}%,0)`;
        [...projectGalleryTrack.children].forEach((slide, slideIndex) => slide.classList.toggle('is-active', slideIndex === galleryIndex));
        projectGalleryPosition.textContent = `${pad(galleryIndex + 1)} / ${pad(total)}`;
        galleryPrev.disabled = galleryIndex === 0;
        galleryNext.disabled = galleryIndex === total - 1;
      };

      const stepGalleryOnWheel = (event) => {
        if (!projectView.classList.contains('is-open')) return;
        event.preventDefault();
        const delta = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
        if (Math.abs(delta) < 8 || galleryWheelLock) return;
        galleryWheelLock = true;
        updateGallery(galleryIndex + (delta > 0 ? 1 : -1));
        setTimeout(() => { galleryWheelLock = false; }, reduceMotion ? 50 : 780);
      };

      const openProject = (index, syncUrl = true) => {
        openProjectIndex = index;
        if (stageHeading) stageHeading.textContent = decodeText(groups.work.entries[index].title);
        projectView.style.setProperty('--project-accent', groups.work.entries[index].accent);
        galleryIndex = 0;
        renderProjectGallery();
        renderProjectStory();
        projectStory.querySelector('.project-story__viewport').scrollTop = 0;
        updateGallery(0);
        projectView.classList.add('is-open');
        projectView.setAttribute('aria-hidden', 'false');
        projectView.inert = false;
        site.inert = true;
        const path = workPaths[index];
        if (syncUrl && path) pushUrl(path, { rivingtonWorkView: 'story' });
        focusOpenedDialog(projectView, projectClose);
      };

      const closeProject = (syncUrl = true) => {
        projectView.classList.remove('is-open');
        projectView.setAttribute('aria-hidden', 'true');
        projectView.inert = true;
        site.inert = false;
        if (stageHeading) stageHeading.textContent = 'Work';
        track.querySelector('.slide.is-active .work-view')?.focus({ preventScroll: true });
        if (!syncUrl || currentProjectPath() !== workPaths[openProjectIndex]) return;
        if (currentWorkView() === 'story') history.back();
        else {
          history.replaceState({ rivingtonWorkIndex: openProjectIndex }, '', '/work');
          syncMetadata();
        }
      };

      prev.addEventListener('click', () => goTo(activeIndex - 1));
      next.addEventListener('click', () => goTo(activeIndex + 1));
      navButtons.forEach((button) => button.addEventListener('click', () => setGroup(button.dataset.group)));
      indexButton?.addEventListener('click', () => setIndex(true));
      homeIndex?.addEventListener('click', () => setIndex(true));
      homeView.addEventListener('click', () => openHomeDestination('intro'));
      homeBrand.addEventListener('click', () => homeMenu.showModal());
      homeMenu.querySelector('.home-menu__close').addEventListener('click', () => homeMenu.close());
      homeMenu.querySelectorAll('[data-destination]').forEach(button => {
        button.addEventListener('click', () => openHomeDestination(button.dataset.destination));
      });
      const showHome = () => {
        home.classList.remove('is-away');
        home.inert = false;
        site.inert = true;
      };
      returnHome.addEventListener('click', (event) => {
        if (directAbout || directWork) return;
        event.preventDefault();
        if ((activeGroup === 'about' && aboutPaths.length) || isWorkLocation()) {
          pushUrl('/');
        }
        showHome();
        homeBrand.focus({ preventScroll: true });
      });
      indexClose.addEventListener('click', () => setIndex(false));
      projectClose.addEventListener('click', () => closeProject());
      galleryPrev.addEventListener('click', () => updateGallery(galleryIndex - 1));
      galleryNext.addEventListener('click', () => updateGallery(galleryIndex + 1));
      projectGallery.addEventListener('wheel', stepGalleryOnWheel, { passive: false });
      const route = (hash, syncUrl = true) => {
        const routeName = hash === '#point' ? 'about' : hash.slice(1);
        if (!hasWork && (routeName === 'portfolio' || routeName === 'work')) return false;
        if (routeName === 'portfolio') {
          enterSite();
          setIndex(true);
          return true;
        }
        if (routeName.startsWith('services-')) {
          const entries = groups.services.entries;
          const service = routeName.slice('services-'.length);
          const index = /^\d+$/.test(service)
            ? [0, 2, 3, 4, 5, 6, 7, 1][Number(service)]
            : entries.findIndex(entry => entry.slug === service);
          if (index === undefined || index < 0) return false;
          openHomeDestination('services', index, syncUrl);
          return true;
        }
        const match = /^(intro|about|services)(?:-(\d+))?$/.exec(routeName);
        if (match) {
          const index = Number(match[2] || 0);
          if (index >= groups[match[1]].entries.length) return false;
          openHomeDestination(match[1], index, syncUrl);
          return true;
        }
        if (Object.hasOwn(groups, routeName)) {
          openHomeDestination(routeName, 0, syncUrl);
          return true;
        }
        return false;
      };
      const routeLink = (link) => {
        const href = link.getAttribute('href');
        if ((href === '/work' || href === '/#work') && hasWork) {
          openHomeDestination('work');
          return true;
        }
        const index = aboutPaths.indexOf(href);
        if (index >= 0) {
          openHomeDestination('about', index);
          return true;
        }
        return href.startsWith('#') && route(href);
      };
      homeMenu.addEventListener('click', event => {
        const link = event.target.closest('a[href]');
        if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (routeLink(link)) {
          event.preventDefault();
          if (homeMenu.open) homeMenu.close();
        }
      });
      site.addEventListener('click', event => {
        const toggle = event.target.closest('.principle-card__toggle');
        if (toggle) {
          const expand = toggle.getAttribute('aria-expanded') !== 'true';
          toggle.setAttribute('aria-expanded', String(expand));
          toggle.nextElementSibling.inert = !expand;
          const feature = toggle.closest('.slide__feature');
          feature.classList.toggle('has-open-card', !!feature.querySelector('.principle-card__toggle[aria-expanded="true"]'));
          return;
        }
        const link = event.target.closest('a[href]');
        if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (!routeLink(link)) return;
        event.preventDefault();
        if (servicesMenu) servicesMenu.open = false;
      });
      document.addEventListener('click', event => {
        if (servicesMenu && !services.contains(event.target)) servicesMenu.open = false;
      });
      site.addEventListener('wheel', (event) => {
        if (event.ctrlKey || event.target.closest('.services-menu')) return;
        if (!usesHorizontalCopy() || projectView.classList.contains('is-open') || indexOverlay.classList.contains('is-open')) return;
        const deltaMode = event.deltaMode;
        const vertical = Math.abs(event.deltaY) >= Math.abs(event.deltaX);
        const delta = vertical ? event.deltaY : event.deltaX;
        const scrollArea = event.target.closest('.slide__feature, .copy-panel--service, .copy-panel--about');
        const readingCopy = vertical && delta !== 0 && scrollArea?.matches('.copy-panel--service-detail, .copy-panel--about');
        if (!readingCopy) copyEdgeScrolls = 0;
        if (vertical && scrollArea) {
          const { scrollTop, scrollHeight, clientHeight } = scrollArea;
          const canScroll = delta < 0 ? scrollTop > 0 : scrollTop + clientHeight < scrollHeight - 1;
          if (readingCopy) {
            const direction = Math.sign(delta);
            if (canScroll || Math.sign(copyEdgeScrolls) !== direction) copyEdgeScrolls = 0;
            if (canScroll) return;
            event.preventDefault();
            if ((deltaMode === WheelEvent.DOM_DELTA_PIXEL && Math.abs(delta) < 8) || sectionWheelLock) return;
            if (copyEdgeScrolls === 0) copyEdgeScrollStartedAt = event.timeStamp;
            copyEdgeScrolls += direction;
            // A single burst of wheel events can arrive before the reader notices the edge.
            if (Math.abs(copyEdgeScrolls) < copyScrollsToChangeSlide ||
                event.timeStamp - copyEdgeScrollStartedAt < copyEdgeScrollDuration) return;
            copyEdgeScrolls = 0;
          }
          const isReading = delta > 0 && scrollArea.classList.contains('has-open-card');
          if (isReading) {
            // Momentum events belong to the gesture that reached the bottom.
            const freshGesture = readingWheel?.area === scrollArea &&
              event.timeStamp - readingWheel.time > wheelGestureGap;
            readingWheel = { area: scrollArea, time: event.timeStamp };
            if (!canScroll && !freshGesture) {
              event.preventDefault();
              return;
            }
          } else {
            readingWheel = undefined;
          }
          if (canScroll) return;
        } else {
          readingWheel = undefined;
        }
        if (!readingCopy && Math.abs(delta) < 8) return;
        event.preventDefault();
        if (sectionWheelLock) return;
        sectionWheelLock = true;
        goTo(activeIndex + (delta > 0 ? 1 : -1));
        setTimeout(() => { sectionWheelLock = false; }, reduceMotion ? 50 : 760);
      }, { passive: false });

      track.addEventListener('pointerdown', (event) => {
        if (activeGroup === 'contact' || event.target.closest('.slide__feature')) return;
        dragging = true;
        dragDistance = 0;
        dragStart = event.clientX;
        dragBase = targetX();
        track.classList.add('is-dragging');
      });
      track.addEventListener('pointermove', (event) => {
        if (!dragging) return;
        const delta = event.clientX - dragStart;
        dragDistance = Math.abs(delta);
        if (dragDistance > 8 && !track.hasPointerCapture(event.pointerId)) track.setPointerCapture(event.pointerId);
        track.style.transform = `translate3d(${dragBase + delta}px,0,0)`;
      });
      const endDrag = (event) => {
        if (!dragging) return;
        const delta = event.clientX - dragStart;
        dragging = false;
        track.classList.remove('is-dragging');
        if (Math.abs(delta) > 70) goTo(activeIndex + (delta < 0 ? 1 : -1));
        else track.style.transform = `translate3d(${targetX()}px,0,0)`;
        setTimeout(() => { dragging = false; }, 30);
      };
      track.addEventListener('pointerup', endDrag);
      track.addEventListener('pointercancel', endDrag);

      addEventListener('keydown', (event) => {
        if (event.key === 'Tab') {
          const modal = [projectView, indexOverlay].find(item => item.classList.contains('is-open'));
          if (modal) {
            const items = [...modal.querySelectorAll('button:not(:disabled), a[href], [tabindex="0"]')];
            const first = items[0];
            const last = items.at(-1);
            if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
            if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
          }
        }
        if (event.key === 'Escape') {
          if (servicesMenu?.open) {
            servicesMenu.open = false;
            servicesMenu.querySelector('summary').focus();
            return;
          }
          if (projectView.classList.contains('is-open')) closeProject();
          else if (indexOverlay.classList.contains('is-open')) setIndex(false);
        }
        if (projectView.classList.contains('is-open')) {
          if (projectStory.contains(event.target)) return;
          if (event.key === 'ArrowUp') updateGallery(galleryIndex - 1);
          if (event.key === 'ArrowDown') updateGallery(galleryIndex + 1);
          return;
        }
        if (home.inert && !projectView.classList.contains('is-open') && !indexOverlay.classList.contains('is-open')) {
          if (event.key === 'ArrowLeft') goTo(activeIndex - 1);
          if (event.key === 'ArrowRight') goTo(activeIndex + 1);
        }
      });
      addEventListener('resize', () => { track.style.transform = `translate3d(${targetX()}px,0,0)`; });

      const homePhotos = [...homeView.querySelectorAll('img')];
      const homeProgress = document.querySelector('.home-progress');
      const homeTicks = Array.from({ length: Math.min(projectStories.length, 12) },
        () => homeProgress.appendChild(document.createElement('span')));
      let homeProject = projectStories.length - 1;
      let homeLoading = false;
      let homePaused = false;
      if (!reduceMotion && hasWork) {
        const pause = document.createElement('button');
        pause.type = 'button';
        pause.className = 'home-pause';
        pause.textContent = 'Pause slideshow';
        pause.setAttribute('aria-pressed', 'false');
        pause.addEventListener('click', () => {
          homePaused = !homePaused;
          home.classList.toggle('is-paused', homePaused);
          pause.setAttribute('aria-pressed', String(homePaused));
        });
        home.append(pause);
      }
      const homeVisible = () => !homePaused && !home.inert && !homeMenu.open && !document.hidden && !indexOverlay.classList.contains('is-open');
      const markHomeProject = () => {
        const currentTick = homeProject % homeTicks.length;
        homeTicks.forEach((tick, index) => tick.classList.toggle('is-current', index === currentTick));
      };
      markHomeProject();

      if (!reduceMotion && hasWork) setInterval(async () => {
        if (homeLoading || !homeVisible()) return;
        homeLoading = true;
        const nextProject = (homeProject + 1) % projectStories.length;
        const gallery = projectStories[nextProject].gallery;
        const cover = indexPreviews[nextProject]?.src ?? gallery[0][0];
        const pair = [cover, (gallery.find(([src]) => src !== cover) ?? gallery[0])[0]];
        try {
          const images = await Promise.all(pair.map(async src => {
            const image = new Image();
            image.src = decodeText(src);
            await image.decode();
            return image;
          }));
          if (homeVisible()) {
            homePhotos.forEach((photo, index) => {
              const outgoing = photo.cloneNode();
              outgoing.classList.add('home-photo-outgoing');
              outgoing.classList.toggle('home-photo-outgoing--right', index === 1);
              outgoing.removeAttribute('fetchpriority');
              homeView.append(outgoing);
              photo.src = images[index].src;
              const fade = outgoing.animate([{ opacity: 1 }, { opacity: 0 }], {
                duration: 2400,
                easing: 'ease-in-out',
                fill: 'forwards'
              });
              fade.finished.then(() => outgoing.remove(), () => outgoing.remove());
            });
            homeProject = nextProject;
            markHomeProject();
          }
        } catch {
          homeProject = nextProject;
          markHomeProject();
        } finally {
          homeLoading = false;
        }
      }, 4000);

      if (!hasWork) {
        [indexButton, homeIndex].filter(Boolean).forEach(button => { button.hidden = true; });
        document.querySelectorAll('[data-group="work"], [data-destination="work"], [data-destination="portfolio"]')
          .forEach(control => { control.hidden = true; });
        navButtons.forEach(button => button.classList.toggle('is-active', button.dataset.group === activeGroup));
      }
      renderTrack();
      renderCopy(true);
      preloadNearby();

      if (directWork) {
        enterSite();
        if (directProject >= 0 && currentWorkView() !== 'deck') openProject(directProject, false);
      } else if (!directAbout && route(location.hash, false) && activeGroup === 'about' && aboutPaths[activeIndex]) {
        history.replaceState(null, '', aboutUrl(activeIndex));
        syncMetadata();
      }
      addEventListener('popstate', () => {
        syncMetadata();
        const projectIndex = workPaths.indexOf(currentProjectPath());
        if (projectView.classList.contains('is-open')) closeProject(false);
        if (indexOverlay.classList.contains('is-open')) setIndex(false);
        if (projectIndex >= 0) {
          setGroup('work', projectIndex, false);
          enterSite();
          if (currentWorkView() !== 'deck') openProject(projectIndex, false);
          return;
        }
        if (hasWork && (location.pathname === '/work' ||
            (location.pathname === '/' && location.hash === '#work'))) {
          setGroup('work', workIndexFromHistory(), false);
          enterSite();
          return;
        }
        const index = aboutPaths.indexOf(location.pathname);
        if (index >= 0) {
          openHomeDestination('about', index, false);
        } else if (!route(location.hash, false) && location.pathname === '/') {
          setGroup(hasWork ? 'work' : 'intro', 0, false);
          showHome();
        }
      });
    })();
